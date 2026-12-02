// Filtros da lista de alertas (empresa, tipo/categoria, subtipo), espelhando o modal
// "Filtrar notificações" do PWA (monitor.js: getEffectiveCompanyIds, fetchWarnings).
import {
  normalizeCategory,
  SUBTYPES_BY_CATEGORY,
  type Alert,
  type AlertCategory,
} from '@/domain/alerts';

export type AlertFilters = {
  /** IDs escolhidos no filtro. `null` = nada salvo ainda (todas as empresas). */
  companyIds: string[] | null;
  /** Categorias ("tipos"). Vazio = todas. */
  categories: AlertCategory[];
  /** Subtipos (campo `type`). Vazio = todos. */
  subtypes: number[];
};

export const EMPTY_FILTERS: AlertFilters = { companyIds: null, categories: [], subtypes: [] };

/** O seletor de tipos do PWA só oferece estas duas (inventário não aparece). */
export const FILTER_CATEGORIES: readonly AlertCategory[] = ['connectivity', 'hardware'];

/** Chave i18n do rótulo de cada subtipo. */
export const SUBTYPE_LABEL_KEYS: Record<number, string> = {
  1: 'subtypes.deviceOffline',
  2: 'subtypes.deviceCreated',
  3: 'subtypes.deviceDeleted',
  4: 'subtypes.concentratorOffline',
  5: 'subtypes.vpnClientOffline',
  6: 'subtypes.cpu',
  7: 'subtypes.disk',
  8: 'subtypes.memory',
  9: 'subtypes.linkOnline',
  10: 'subtypes.linkCreated',
  11: 'subtypes.linkOffline',
  12: 'subtypes.linkDegraded',
  13: 'subtypes.temperature',
};

export type SubtypeOption = { value: number; category: AlertCategory };

/** Subtipos oferecidos para as categorias marcadas (nenhuma marcada → todos, como no PWA). */
export function getSubtypeOptions(categories: readonly AlertCategory[]): SubtypeOption[] {
  const use = categories.length > 0 ? categories : (Object.keys(SUBTYPES_BY_CATEGORY) as AlertCategory[]);
  return use.flatMap((category) => SUBTYPES_BY_CATEGORY[category].map((value) => ({ value, category })));
}

/** Remove os subtipos que deixaram de ser permitidos depois de trocar as categorias. */
export function pruneSubtypes(categories: readonly AlertCategory[], subtypes: readonly number[]): number[] {
  const allowed = new Set(getSubtypeOptions(categories).map((o) => o.value));
  return subtypes.filter((s) => allowed.has(s));
}

/**
 * Empresas enviadas em `POST notification/company`.
 * SEMPRE a interseção com o `GET company` do usuário atual: as preferências sobrevivem ao
 * logout e a API não valida se `companies[]` pertence a quem chama. Interseção vazia → todas.
 */
export function getEffectiveCompanyIds(
  selected: readonly string[] | null,
  available: readonly string[],
): string[] {
  const availableSet = new Set(available);
  const chosen = (selected ?? []).filter((id) => availableSet.has(id));
  const ids = chosen.length > 0 ? chosen : [...availableSet];
  return [...new Set(ids)].sort();
}

/** Há filtro ativo? (empresas efetivas ≠ todas, ou alguma categoria/subtipo marcado). */
export function isFilterActive(filters: AlertFilters, available: readonly string[]): boolean {
  const effective = getEffectiveCompanyIds(filters.companyIds, available);
  const allCount = new Set(available).size;
  return effective.length < allCount || filters.categories.length > 0 || filters.subtypes.length > 0;
}

/** Filtro no cliente (empresa por company_id, categoria e subtipo em E), como no fetchWarnings. */
export function filterAlerts<T extends Pick<Alert, 'company_id' | 'category' | 'type'>>(
  alerts: readonly T[],
  filters: Pick<AlertFilters, 'categories' | 'subtypes'>,
  companyIds?: readonly string[],
): T[] {
  const companies = companyIds && companyIds.length > 0 ? new Set(companyIds.map(String)) : null;
  const categories = new Set<string>(filters.categories);
  const subtypes = new Set(filters.subtypes.map(String));

  return alerts.filter((alert) => {
    if (companies && alert.company_id !== null && alert.company_id !== undefined && alert.company_id !== '') {
      if (!companies.has(String(alert.company_id).trim())) return false;
    }
    if (categories.size > 0 && !categories.has(normalizeCategory(alert.category) ?? '')) return false;
    if (subtypes.size > 0 && !subtypes.has(String(alert.type ?? '').trim())) return false;
    return true;
  });
}

const VALID_CATEGORIES = Object.keys(SUBTYPES_BY_CATEGORY);

function toIntList(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(Number).filter((n) => Number.isInteger(n)))];
}

/** Ids de empresa são UUIDs (texto): aceita string não vazia; número salvo por versão antiga vira texto. */
function toIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids = value
    .filter((v) => typeof v === 'string' || typeof v === 'number')
    .map((v) => String(v).trim())
    .filter((v) => v !== '');
  return [...new Set(ids)];
}

/** Lê o JSON salvo, descartando qualquer valor inválido. */
export function parseFilters(raw: string | null): AlertFilters {
  if (!raw) return EMPTY_FILTERS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_FILTERS;
  }
  if (!data || typeof data !== 'object') return EMPTY_FILTERS;
  const d = data as Record<string, unknown>;
  const companyIds = toIdList(d.companyIds);
  const categories = Array.isArray(d.categories)
    ? [...new Set(d.categories.filter((c): c is AlertCategory => VALID_CATEGORIES.includes(String(c))))]
    : [];
  const subtypes = pruneSubtypes(categories, toIntList(d.subtypes));
  return { companyIds: companyIds.length > 0 ? companyIds : null, categories, subtypes };
}

export function serializeFilters(filters: AlertFilters): string {
  return JSON.stringify(filters);
}
