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

// Ids de empresa da API são UUIDs (texto), em ordem alfabética: C1 < C2 < C3.
const C1 = '03fc1885-d98f-40e7-bc54-c8647aa4612b';
const C2 = '075009e6-9e7c-440c-a02e-3dc4972f643e';
const C3 = '10235935-9300-458e-a405-87ca1822ea83';
const C_OTHER = 'ffffffff-0000-4000-8000-000000000001';
const C_OTHER2 = 'ffffffff-0000-4000-8000-000000000002';

const alerts: A[] = [
  { id: 1, company_id: C1, category: 'connectivity', type: 1 },
  { id: 2, company_id: C1, category: 'hardware', type: 6 },
  { id: 3, company_id: ` ${C2} `, category: 'Hardware', type: '7' },
  { id: 4, company_id: C3, category: 'inventory', type: 2 },
  { id: 5, company_id: null, category: 'connectivity', type: 11 },
];

const ids = (list: A[]) => list.map((a) => a.id);

describe('getEffectiveCompanyIds', () => {
  it('uses all available companies when nothing is saved', () => {
    expect(getEffectiveCompanyIds(null, [C3, C1, C2])).toEqual([C1, C2, C3]);
  });

  it('keeps only saved ids that the current user can see', () => {
    expect(getEffectiveCompanyIds([C2, C_OTHER], [C1, C2, C3])).toEqual([C2]);
  });

  it('never sends ids from another user (prefs survive logout)', () => {
    // ids salvos por outro usuário no mesmo aparelho
    expect(getEffectiveCompanyIds([C_OTHER, C_OTHER2], [C1, C2])).toEqual([C1, C2]);
  });

  it('returns sorted unique ids', () => {
    expect(getEffectiveCompanyIds([C3, C1, C3], [C1, C2, C3])).toEqual([C1, C3]);
  });

  it('returns empty when the user has no companies', () => {
    expect(getEffectiveCompanyIds([C1], [])).toEqual([]);
  });
});

describe('isFilterActive', () => {
  it('is inactive with defaults or with every company selected', () => {
    expect(isFilterActive(EMPTY_FILTERS, [C1, C2])).toBe(false);
    expect(isFilterActive({ ...EMPTY_FILTERS, companyIds: [C2, C1] }, [C1, C2])).toBe(false);
  });

  it('is active with a subset of companies, a category or a subtype', () => {
    expect(isFilterActive({ ...EMPTY_FILTERS, companyIds: [C1] }, [C1, C2])).toBe(true);
    expect(isFilterActive({ ...EMPTY_FILTERS, categories: ['hardware'] }, [C1])).toBe(true);
    expect(isFilterActive({ ...EMPTY_FILTERS, subtypes: [1] }, [C1])).toBe(true);
  });

  it('ignores stale ids that fall back to all companies', () => {
    expect(isFilterActive({ ...EMPTY_FILTERS, companyIds: [C_OTHER] }, [C1, C2])).toBe(false);
  });
});

describe('filterAlerts', () => {
  it('returns everything without filters', () => {
    expect(ids(filterAlerts(alerts, EMPTY_FILTERS))).toEqual([1, 2, 3, 4, 5]);
  });

  it('filters by company_id, keeping alerts without company', () => {
    expect(ids(filterAlerts(alerts, EMPTY_FILTERS, [C1, C2]))).toEqual([1, 2, 3, 5]);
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
    const f = { companyIds: [C1, C2], categories: ['hardware' as const], subtypes: [6] };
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
        JSON.stringify({
          companyIds: [C1, '  ', {}, null, C1],
          categories: ['hardware', 'bogus'],
          subtypes: [1, 6],
        }),
      ),
    ).toEqual({ companyIds: [C1], categories: ['hardware'], subtypes: [6] });
    expect(parseFilters(JSON.stringify({ companyIds: [] })).companyIds).toBeNull();
  });
});
