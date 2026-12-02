import {
  DEFAULT_POLL_INTERVAL,
  loadAlertPrefs,
  parsePollInterval,
  parseSoundEnabled,
  POLL_INTERVAL_OPTIONS,
  saveFilters,
  savePollInterval,
  saveSoundEnabled,
} from '../alertPrefs';

const mockStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockStore.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      mockStore.set(k, v);
    }),
    removeItem: jest.fn(async (k: string) => {
      mockStore.delete(k);
    }),
  },
}));

beforeEach(() => mockStore.clear());

describe('poll interval', () => {
  it('has the same options as the PWA', () => {
    expect([...POLL_INTERVAL_OPTIONS]).toEqual([30000, 60000, 300000, 600000, 900000]);
  });

  it('accepts only listed values', () => {
    expect(parsePollInterval('300000')).toBe(300000);
    expect(parsePollInterval('12345')).toBe(DEFAULT_POLL_INTERVAL);
    expect(parsePollInterval(null)).toBe(DEFAULT_POLL_INTERVAL);
  });
});

describe('sound', () => {
  it('is on unless explicitly off', () => {
    expect(parseSoundEnabled(null)).toBe(true);
    expect(parseSoundEnabled('on')).toBe(true);
    expect(parseSoundEnabled('off')).toBe(false);
  });
});

describe('load/save', () => {
  it('returns defaults when nothing is stored', async () => {
    await expect(loadAlertPrefs()).resolves.toEqual({
      filters: { companyIds: null, categories: [], subtypes: [] },
      pollInterval: 30000,
      soundEnabled: true,
    });
  });

  it('persists and reads back', async () => {
    const ids = ['b73d7a20-a33c-42ea-a0c4-5fe67151babb', '03fc1885-d98f-40e7-bc54-c8647aa4612b'];
    await saveFilters({ companyIds: ids, categories: ['hardware'], subtypes: [7] });
    await savePollInterval(600000);
    await saveSoundEnabled(false);
    await expect(loadAlertPrefs()).resolves.toEqual({
      filters: { companyIds: ids, categories: ['hardware'], subtypes: [7] },
      pollInterval: 600000,
      soundEnabled: false,
    });
  });
});
