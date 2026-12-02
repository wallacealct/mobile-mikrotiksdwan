import { api, getAlerts, getCompanies } from '../endpoints';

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
