import { canUseMonitor, sessionFromLoginData } from '../session';

describe('sessionFromLoginData', () => {
  it('keeps only whitelisted fields (never 2FA secrets)', () => {
    const session = sessionFromLoginData({
      id: '7f32bbf0-1d67-454b-89fd-6e78bec06699',
      name: 'Ana',
      email: 'ana@example.com',
      profile_id: 2,
      company_id: '5017cf38-f8a8-4353-afb9-c3d0a9376ab8',
      company_name: 'ACME',
      token: 'jwt',
      two_factor_secret: 'SECRET',
      two_factor_recovery_codes: ['a', 'b'],
      password: 'x',
    });
    expect(session).toEqual({
      id: '7f32bbf0-1d67-454b-89fd-6e78bec06699',
      name: 'Ana',
      email: 'ana@example.com',
      profile_id: 2,
      company_id: '5017cf38-f8a8-4353-afb9-c3d0a9376ab8',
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
