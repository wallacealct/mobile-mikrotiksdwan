import { detectNewAlerts } from '../newAlerts';

describe('detectNewAlerts', () => {
  it('does not report anything on the first load', () => {
    const r = detectNewAlerts(null, [{ id: 1 }, { id: 2 }]);
    expect(r.newIds).toEqual([]);
    expect([...r.baseline]).toEqual(['1', '2']);
  });

  it('reports ids that were not in the previous fetch', () => {
    const first = detectNewAlerts(null, [{ id: 1 }, { id: 2 }]);
    const second = detectNewAlerts(first.baseline, [{ id: 3 }, { id: '1' }, { id: 2 }]);
    expect(second.newIds).toEqual(['3']);
  });

  it('does not report when alerts only disappear', () => {
    const first = detectNewAlerts(null, [{ id: 1 }, { id: 2 }]);
    expect(detectNewAlerts(first.baseline, [{ id: 1 }]).newIds).toEqual([]);
  });

  it('treats an empty first load as the baseline (PWA edge case)', () => {
    const first = detectNewAlerts(null, []);
    expect(first.newIds).toEqual([]);
    expect(detectNewAlerts(first.baseline, [{ id: 9 }]).newIds).toEqual(['9']);
  });

  it('reports an id that comes back after leaving', () => {
    const a = detectNewAlerts(null, [{ id: 1 }]);
    const b = detectNewAlerts(a.baseline, []);
    expect(detectNewAlerts(b.baseline, [{ id: 1 }]).newIds).toEqual(['1']);
  });
});
