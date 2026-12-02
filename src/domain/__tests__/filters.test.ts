import type { Alert } from '../alerts';
import {
  EMPTY_FILTERS,
  filterAlerts,
  getEffectiveCompanyIds,
  getSubtypeOptions,
  isFilterActive,
  parseFilters,
  pruneSubtypes,
  serializeFilters,
} from '../filters';

type A = Pick<Alert, 'id' | 'company_id' | 'category' | 'type'>;

const alerts: A[] = [
  { id: 1, company_id: 10, category: 'connectivity', type: 1 },
  { id: 2, company_id: 10, category: 'hardware', type: 6 },
  { id: 3, company_id: '20', category: 'Hardware', type: '7' },
  { id: 4, company_id: 30, category: 'inventory', type: 2 },
  { id: 5, company_id: null, category: 'connectivity', type: 11 },
];

const ids = (list: A[]) => list.map((a) => a.id);

describe('getEffectiveCompanyIds', () => {
  it('uses all available companies when nothing is saved', () => {
    expect(getEffectiveCompanyIds(null, [30, 10, 20])).toEqual([10, 20, 30]);
  });

  it('keeps only saved ids that the current user can see', () => {
    expect(getEffectiveCompanyIds([20, 99], [10, 20, 30])).toEqual([20]);
  });

  it('never sends ids from another user (prefs survive logout)', () => {
    // ids salvos por outro usuário no mesmo aparelho
    expect(getEffectiveCompanyIds([77, 88], [10, 20])).toEqual([10, 20]);
  });

  it('returns sorted unique ids', () => {
    expect(getEffectiveCompanyIds([30, 10, 30], [10, 20, 30])).toEqual([10, 30]);
  });

  it('returns empty when the user has no companies', () => {
    expect(getEffectiveCompanyIds([1], [])).toEqual([]);
  });
});

describe('isFilterActive', () => {
  it('is inactive with defaults or with every company selected', () => {
    expect(isFilterActive(EMPTY_FILTERS, [10, 20])).toBe(false);
    expect(isFilterActive({ ...EMPTY_FILTERS, companyIds: [20, 10] }, [10, 20])).toBe(false);
  });

  it('is active with a subset of companies, a category or a subtype', () => {
    expect(isFilterActive({ ...EMPTY_FILTERS, companyIds: [10] }, [10, 20])).toBe(true);
    expect(isFilterActive({ ...EMPTY_FILTERS, categories: ['hardware'] }, [10])).toBe(true);
    expect(isFilterActive({ ...EMPTY_FILTERS, subtypes: [1] }, [10])).toBe(true);
  });

  it('ignores stale ids that fall back to all companies', () => {
    expect(isFilterActive({ ...EMPTY_FILTERS, companyIds: [99] }, [10, 20])).toBe(false);
  });
});

describe('filterAlerts', () => {
  it('returns everything without filters', () => {
    expect(ids(filterAlerts(alerts, EMPTY_FILTERS))).toEqual([1, 2, 3, 4, 5]);
  });

  it('filters by company_id, keeping alerts without company', () => {
    expect(ids(filterAlerts(alerts, EMPTY_FILTERS, [10, 20]))).toEqual([1, 2, 3, 5]);
  });

  it('filters by category (case-insensitive)', () => {
    expect(ids(filterAlerts(alerts, { categories: ['hardware'], subtypes: [] }))).toEqual([2, 3]);
  });

  it('filters by subtype (number or string type)', () => {
    expect(ids(filterAlerts(alerts, { categories: [], subtypes: [7, 11] }))).toEqual([3, 5]);
  });

  it('combines category and subtype with AND', () => {
    expect(ids(filterAlerts(alerts, { categories: ['hardware'], subtypes: [6] }))).toEqual([2]);
    expect(ids(filterAlerts(alerts, { categories: ['connectivity'], subtypes: [6] }))).toEqual([]);
  });
});

describe('subtype options', () => {
  it('lists all 13 subtypes when no category is selected', () => {
    expect(
      getSubtypeOptions([])
        .map((o) => o.value)
        .sort((a, b) => a - b),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  });

  it('lists only the subtypes of the selected categories', () => {
    expect(getSubtypeOptions(['hardware']).map((o) => o.value)).toEqual([6, 7, 8, 13]);
  });

  it('prunes subtypes that are no longer allowed', () => {
    expect(pruneSubtypes(['hardware'], [1, 6, 13])).toEqual([6, 13]);
    expect(pruneSubtypes([], [1, 6])).toEqual([1, 6]);
  });
});

describe('parseFilters / serializeFilters', () => {
  it('round-trips', () => {
    const f = { companyIds: [10, 20], categories: ['hardware' as const], subtypes: [6] };
    expect(parseFilters(serializeFilters(f))).toEqual(f);
  });

  it('falls back to defaults on missing or broken data', () => {
    expect(parseFilters(null)).toEqual(EMPTY_FILTERS);
    expect(parseFilters('not json')).toEqual(EMPTY_FILTERS);
    expect(parseFilters('[1,2]')).toEqual(EMPTY_FILTERS);
  });

  it('drops invalid values', () => {
    expect(
      parseFilters(
        JSON.stringify({ companyIds: ['10', 'x', 1.5], categories: ['hardware', 'bogus'], subtypes: [1, 6] }),
      ),
    ).toEqual({ companyIds: [10], categories: ['hardware'], subtypes: [6] });
    expect(parseFilters(JSON.stringify({ companyIds: [] })).companyIds).toBeNull();
  });
});
