import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { dismissAlert, getAlerts, getCompanies, restoreAlert } from '@/api/endpoints';
import { sortAlertsByDateDesc, type Alert } from '@/domain/alerts';
import { filterAlerts, getEffectiveCompanyIds, isFilterActive } from '@/domain/filters';
import { useAlertPrefs } from '@/prefs/AlertPrefsContext';

export const queryKeys = {
  companies: ['companies'] as const,
  alertsRoot: ['alerts'] as const,
  alerts: (companyIds: readonly string[]) => ['alerts', companyIds] as const,
};

export function useCompanies() {
  return useQuery({ queryKey: queryKeys.companies, queryFn: getCompanies, staleTime: 5 * 60_000 });
}

/**
 * Alertas das empresas do filtro (interseção com o `GET company` do usuário atual),
 * com o filtro de tipo/subtipo aplicado no cliente e o intervalo de polling dos ajustes.
 */
export function useAlerts() {
  const { loaded, filters, pollInterval } = useAlertPrefs();
  const companies = useCompanies();

  const availableIds = useMemo(() => (companies.data ?? []).map((c) => c.id), [companies.data]);
  const companyIds = useMemo(
    () => getEffectiveCompanyIds(filters.companyIds, availableIds),
    [filters.companyIds, availableIds],
  );

  const alerts = useQuery({
    queryKey: queryKeys.alerts(companyIds),
    queryFn: async () => sortAlertsByDateDesc(await getAlerts(companyIds)),
    enabled: loaded && companies.isSuccess,
    refetchInterval: pollInterval,
    refetchIntervalInBackground: false,
  });

  const filtered = useMemo(
    () => (alerts.data ? filterAlerts(alerts.data, filters, companyIds) : undefined),
    [alerts.data, filters, companyIds],
  );

  /** Muda quando empresas/tipos/subtipos mudam (zera a detecção de alertas novos). */
  const filterKey = JSON.stringify([companyIds, filters.categories, filters.subtypes]);
  const filterActive = companies.isSuccess && isFilterActive(filters, availableIds);

  return { companies, alerts, filtered, filterKey, filterActive };
}

type ToggleVars = { id: Alert['id']; dismiss: boolean };
type Snapshot = [readonly unknown[], Alert[] | undefined][];

/** Dispensar/voltar com update otimista e rollback em caso de erro. */
export function useToggleAlert(onError?: () => void) {
  const queryClient = useQueryClient();

  return useMutation<void, unknown, ToggleVars, { snapshot: Snapshot }>({
    mutationFn: ({ id, dismiss }) => (dismiss ? dismissAlert(id) : restoreAlert(id)),
    onMutate: async ({ id, dismiss }) => {
      // Evita que um polling em voo sobrescreva o estado otimista.
      await queryClient.cancelQueries({ queryKey: queryKeys.alertsRoot });
      const snapshot = queryClient.getQueriesData<Alert[]>({ queryKey: queryKeys.alertsRoot });
      queryClient.setQueriesData<Alert[]>({ queryKey: queryKeys.alertsRoot }, (old) =>
        old?.map((a) => (String(a.id) === String(id) ? { ...a, read: dismiss ? 1 : 0 } : a)),
      );
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
      onError?.();
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.alertsRoot });
    },
  });
}
