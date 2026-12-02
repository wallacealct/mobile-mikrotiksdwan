import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { EMPTY_FILTERS, type AlertFilters } from '@/domain/filters';
import {
  DEFAULT_POLL_INTERVAL,
  loadAlertPrefs,
  saveFilters,
  savePollInterval,
  saveSoundEnabled,
  type PollInterval,
} from '@/prefs/alertPrefs';

type AlertPrefsContextValue = {
  loaded: boolean;
  filters: AlertFilters;
  setFilters: (filters: AlertFilters) => void;
  pollInterval: PollInterval;
  setPollInterval: (value: PollInterval) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
};

const AlertPrefsContext = createContext<AlertPrefsContextValue | null>(null);

/** Filtros, intervalo e som compartilhados entre a lista e os ajustes, persistidos no AsyncStorage. */
export function AlertPrefsProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [filters, setFiltersState] = useState<AlertFilters>(EMPTY_FILTERS);
  const [pollInterval, setPollIntervalState] = useState<PollInterval>(DEFAULT_POLL_INTERVAL);
  const [soundEnabled, setSoundEnabledState] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadAlertPrefs()
      .then((prefs) => {
        if (cancelled) return;
        setFiltersState(prefs.filters);
        setPollIntervalState(prefs.pollInterval);
        setSoundEnabledState(prefs.soundEnabled);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AlertPrefsContextValue>(
    () => ({
      loaded,
      filters,
      setFilters: (next) => {
        setFiltersState(next);
        saveFilters(next);
      },
      pollInterval,
      setPollInterval: (next) => {
        setPollIntervalState(next);
        savePollInterval(next);
      },
      soundEnabled,
      setSoundEnabled: (next) => {
        setSoundEnabledState(next);
        saveSoundEnabled(next);
      },
    }),
    [loaded, filters, pollInterval, soundEnabled],
  );

  return <AlertPrefsContext.Provider value={value}>{children}</AlertPrefsContext.Provider>;
}

export function useAlertPrefs(): AlertPrefsContextValue {
  const ctx = useContext(AlertPrefsContext);
  if (!ctx) {
    throw new Error('useAlertPrefs must be used inside AlertPrefsProvider');
  }
  return ctx;
}
