import en from '@/i18n/en.json';
import ptBR from '@/i18n/pt-BR.json';
import { colors } from '@/theme/tokens';

import {
  getAlertTitle,
  getCategoryColor,
  getSubtypesForCategories,
  parseApiDate,
  sortAlertsByDateDesc,
  SUBTYPES_BY_CATEGORY,
  type Alert,
} from '../alerts';

function makeT(dict: Record<string, Record<string, string>>) {
  return (key: string) => {
    const [ns, k] = key.split('.');
    return dict[ns]?.[k] ?? key;
  };
}

const tEn = makeT(en as unknown as Record<string, Record<string, string>>);
const tPt = makeT(ptBR as unknown as Record<string, Record<string, string>>);

const base: Partial<Alert> = { device_name: 'RB-01', interface: 'ether1', description: 'desc' };

describe('getAlertTitle', () => {
  const expectedEn: Record<number, string> = {
    1: 'Device "RB-01" is offline',
    2: 'Device "RB-01" created',
    3: 'Device "RB-01" deleted',
    4: 'VPN concentrator "RB-01" is offline',
    5: 'Client VPN "RB-01" is offline',
    6: 'Device "RB-01" reached 80% CPU usage.',
    7: 'Device "RB-01" reached 80% disk usage.',
    8: 'Device "RB-01" reached 80% memory usage.',
    9: 'Link online on the device "RB-01" (ether1)',
    10: 'Link created on the device "RB-01" (ether1)',
    11: 'Link offline on the device "RB-01" (ether1)',
    12: 'Link degraded on the device "RB-01" (ether1)',
    13: 'Device "RB-01" reached 60ºC temperature.',
  };

  it.each(Object.entries(expectedEn))('type %s (en)', (type, title) => {
    expect(getAlertTitle({ ...base, type: Number(type) }, tEn)).toBe(title);
  });

  it('covers all 13 types', () => {
    expect(Object.keys(expectedEn)).toHaveLength(13);
  });

  it('uses the pt-BR dictionary', () => {
    expect(getAlertTitle({ ...base, type: 1 }, tPt)).toBe('Dispositivo "RB-01" está offline');
    expect(getAlertTitle({ ...base, type: 12 }, tPt)).toBe('Link degradado no dispositivo "RB-01" (ether1)');
  });

  it('accepts type as a string', () => {
    expect(getAlertTitle({ ...base, type: '6' }, tEn)).toBe(expectedEn[6]);
  });

  it('omits the interface when missing', () => {
    expect(getAlertTitle({ device_name: 'X', type: 9 }, tEn)).toBe('Link online on the device "X"');
  });

  it('falls back to description when there is no device_name', () => {
    expect(getAlertTitle({ type: 1, device_name: null, description: 'Custom text' }, tEn)).toBe('Custom text');
  });

  it('unknown type uses description, otherwise a generic title', () => {
    expect(getAlertTitle({ ...base, type: 99 }, tEn)).toBe('desc');
    expect(getAlertTitle({ device_name: 'RB', type: 99 }, tEn)).toBe('Alert "RB"');
    expect(getAlertTitle(null, tEn)).toBe('Alert');
  });
});

describe('subtypes by category', () => {
  it('maps each category to its types', () => {
    expect(SUBTYPES_BY_CATEGORY.hardware).toEqual([6, 7, 8, 13]);
    expect(SUBTYPES_BY_CATEGORY.connectivity).toEqual([1, 4, 5, 9, 10, 11, 12]);
    expect(SUBTYPES_BY_CATEGORY.inventory).toEqual([2, 3]);
  });

  it('covers 1..13 exactly once', () => {
    const all = Object.values(SUBTYPES_BY_CATEGORY).flat().sort((a, b) => a - b);
    expect(all).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  });

  it('combines selected categories (none selected = all)', () => {
    expect(getSubtypesForCategories(['inventory', 'hardware'])).toEqual([2, 3, 6, 7, 8, 13]);
    expect(getSubtypesForCategories([])).toHaveLength(13);
  });
});

describe('category color', () => {
  it('connectivity danger, hardware warning, inventory info, other neutral', () => {
    const c = colors.light;
    expect(getCategoryColor('connectivity', c)).toBe(c.danger);
    expect(getCategoryColor('Hardware', c)).toBe(c.warning);
    expect(getCategoryColor('inventory', c)).toBe(c.info);
    expect(getCategoryColor(null, c)).toBe(c.neutral);
  });
});

describe('dates', () => {
  it('parses the API date as UTC', () => {
    expect(parseApiDate('2026-12-01 13:45:10')?.toISOString()).toBe('2026-12-01T13:45:10.000Z');
    expect(parseApiDate('garbage')).toBeNull();
    expect(parseApiDate(null)).toBeNull();
  });

  it('sorts newest first', () => {
    const list = [
      { id: 1, date_start: '2026-01-01 00:00:00' },
      { id: 2, date_start: '2026-03-01 00:00:00' },
      { id: 3, date_start: '2026-02-01 00:00:00' },
    ];
    expect(sortAlertsByDateDesc(list).map((a) => a.id)).toEqual([2, 3, 1]);
  });
});
