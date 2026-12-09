import { api, getAlerts, getCompanies, loginWithCode } from '../endpoints';

const UUID_A = '03fc1885-d98f-40e7-bc54-c8647aa4612b';
const UUID_B = '075009e6-9e7c-440c-a02e-3dc4972f643e';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('getCompanies', () => {
  it('keeps UUID ids as text (regressão: Number(uuid) virava NaN e a lista ficava vazia)', async () => {
    jest.spyOn(api, 'request').mockResolvedValue({
      data: [
        { id: UUID_A, name: 'Nethexa', user_id: 'x' },
        { id: UUID_B, name: 'DOK' },
        { id: '', name: 'sem id' },
        null,
      ],
    });
    await expect(getCompanies()).resolves.toEqual([
      { id: UUID_A, name: 'Nethexa' },
      { id: UUID_B, name: 'DOK' },
    ]);
  });

  it('returns an empty list for an unexpected payload', async () => {
    jest.spyOn(api, 'request').mockResolvedValue({ data: 'oops' });
    await expect(getCompanies()).resolves.toEqual([]);
  });
});

describe('getAlerts', () => {
  it('posts the UUIDs and keeps only status 1', async () => {
    const request = jest.spyOn(api, 'request').mockResolvedValue({
      data: [
        { id: 1, status: 1 },
        { id: 2, status: 2 },
      ],
    });
    const result = await getAlerts([UUID_A, UUID_B]);
    expect(request).toHaveBeenCalledWith('notification/company', {
      method: 'POST',
      body: { companies: [UUID_A, UUID_B] },
    });
    expect(result.map((a) => a.id)).toEqual([1]);
  });

  it('does not call the API without companies', async () => {
    const request = jest.spyOn(api, 'request');
    await expect(getAlerts([])).resolves.toEqual([]);
    expect(request).not.toHaveBeenCalled();
  });
});

describe('loginWithCode', () => {
  it('posts only the code, without auth, and keeps just the session whitelist', async () => {
    const request = jest.spyOn(api, 'request').mockResolvedValue({
      data: {
        id: UUID_A,
        name: 'Ana',
        email: 'ana@example.com',
        profile_id: 2,
        company_id: UUID_B,
        company_name: 'DOK',
        token: 'jwt-token',
        two_factor_secret: 'nao-deve-ficar',
      },
    });
    const session = await loginWithCode('code-from-qr');
    expect(request).toHaveBeenCalledWith('auth/app-login/exchange', {
      method: 'POST',
      body: { code: 'code-from-qr' },
      auth: false,
    });
    expect(session.token).toBe('jwt-token');
    expect(JSON.stringify(session)).not.toContain('two_factor');
  });

  it('fails when the API returns no session', async () => {
    jest.spyOn(api, 'request').mockResolvedValue({ data: {} });
    await expect(loginWithCode('x')).rejects.toBeDefined();
  });
});
