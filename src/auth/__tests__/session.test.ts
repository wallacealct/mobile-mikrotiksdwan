import { canUseMonitor, sessionFromLoginData } from '../session';

describe('sessionFromLoginData', () => {
  it('keeps only whitelisted fields (never 2FA secrets)', () => {
    const session = sessionFromLoginData({
      id: 7,
      name: 'Ana',
      email: 'ana@example.com',
      profile_id: 2,
      company_id: 10,
      company_name: 'ACME',
      token: 'jwt',
      two_factor_secret: 'SECRET',
      two_factor_recovery_codes: ['a', 'b'],
      password: 'x',
    });
    expect(session).toEqual({
      id: 7,
      name: 'Ana',
      email: 'ana@example.com',
      profile_id: 2,
      company_id: 10,
      company_name: 'ACME',
      token: 'jwt',
    });
    expect(JSON.stringify(session)).not.toMatch(/two_factor|SECRET/);
  });

  it('rejects data without a token', () => {
    expect(sessionFromLoginData({ id: 1 })).toBeNull();
    expect(sessionFromLoginData(null)).toBeNull();
  });
});

describe('canUseMonitor', () => {
  it('allows only the profiles that GET company accepts (2, 3, 4)', () => {
    expect(canUseMonitor(2)).toBe(true);
    expect(canUseMonitor(3)).toBe(true);
    expect(canUseMonitor(4)).toBe(true);
    expect(canUseMonitor(1)).toBe(false);
    expect(canUseMonitor(5)).toBe(false);
    expect(canUseMonitor(null)).toBe(false);
  });
});
