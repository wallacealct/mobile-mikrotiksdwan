import { ApiError, createApiClient } from '../client';

type Call = { url: string; init: RequestInit };

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function authHeader(init: RequestInit): string | undefined {
  return (init.headers as Record<string, string>).Authorization;
}

/**
 * Servidor falso: aceita só o token "válido" atual; auth/refresh troca o token
 * (rotaciona, como a API real) e invalida o anterior.
 */
function setup(
  opts: {
    refreshStatus?: number;
    refreshToken?: string | null;
    alwaysUnauthorized?: boolean;
    refreshNetworkError?: boolean;
  } = {},
) {
  let token: string | null = 'old';
  let serverValid = 'new';
  const calls: Call[] = [];
  const onAuthFailure = jest.fn(async () => {
    token = null;
  });

  let releaseRefresh: () => void = () => {};
  const refreshGate = new Promise<void>((resolve) => {
    releaseRefresh = resolve;
  });

  const fetchImpl = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith('auth/refresh')) {
      await refreshGate;
      if (opts.refreshNetworkError) throw new TypeError('Network request failed');
      const status = opts.refreshStatus ?? 200;
      if (status !== 200) return jsonResponse(status, { message: 'Invalid token.' });
      const next = opts.refreshToken === undefined ? 'new' : opts.refreshToken;
      serverValid = next ?? '';
      return jsonResponse(200, { data: { token: next } });
    }
    if (!opts.alwaysUnauthorized && authHeader(init) === `Bearer ${serverValid}`) {
      return jsonResponse(200, { data: url });
    }
    return jsonResponse(401, { message: 'Unauthorized' });
  });

  const client = createApiClient({
    baseUrl: 'https://api.test/api/',
    getToken: () => token,
    setToken: (t) => {
      token = t;
    },
    onAuthFailure,
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });

  return {
    client,
    calls,
    onAuthFailure,
    releaseRefresh: () => releaseRefresh(),
    getToken: () => token,
    refreshCalls: () => calls.filter((c) => c.url.endsWith('auth/refresh')),
  };
}

describe('api client refresh (single-flight)', () => {
  it('two simultaneous 401s trigger exactly one refresh and both retry with the new token', async () => {
    const env = setup();
    const p1 = env.client.request('company');
    const p2 = env.client.request('notification/company', { method: 'POST', body: { companies: [1] } });

    // Deixa as duas requisições receberem 401 e ficarem esperando o refresh.
    await new Promise((r) => setTimeout(r, 0));
    env.releaseRefresh();

    await expect(p1).resolves.toEqual({ data: 'https://api.test/api/company' });
    await expect(p2).resolves.toEqual({ data: 'https://api.test/api/notification/company' });

    expect(env.refreshCalls()).toHaveLength(1);
    expect(JSON.parse(String(env.refreshCalls()[0].init.body))).toEqual({ token: 'old' });

    const retries = env.calls.filter(
      (c) => !c.url.endsWith('auth/refresh') && authHeader(c.init) === 'Bearer new',
    );
    expect(retries.map((c) => c.url).sort()).toEqual([
      'https://api.test/api/company',
      'https://api.test/api/notification/company',
    ]);
    expect(env.calls).toHaveLength(5); // 2 originais + 1 refresh + 2 retries
    expect(env.getToken()).toBe('new');
    expect(env.onAuthFailure).not.toHaveBeenCalled();
  });

  it('a late 401 (arriving after the refresh finished) reuses the new token without a second refresh', async () => {
    let token: string | null = 'old';
    let releaseLate: () => void = () => {};
    const lateGate = new Promise<void>((r) => {
      releaseLate = r;
    });
    const calls: string[] = [];
    const fetchImpl = jest.fn(async (url: string, init: RequestInit) => {
      const auth = authHeader(init);
      calls.push(`${url} ${auth ?? '-'}`);
      if (url.endsWith('auth/refresh')) return jsonResponse(200, { data: { token: 'new' } });
      if (url.endsWith('slow') && auth === 'Bearer old') {
        await lateGate; // resposta 401 atrasada
      }
      return auth === 'Bearer new' ? jsonResponse(200, { ok: url }) : jsonResponse(401, {});
    });
    const onAuthFailure = jest.fn();
    const client = createApiClient({
      baseUrl: 'https://api.test/api/',
      getToken: () => token,
      setToken: (t) => {
        token = t;
      },
      onAuthFailure,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const slow = client.request('slow');
    await expect(client.request('fast')).resolves.toEqual({ ok: 'https://api.test/api/fast' });
    expect(token).toBe('new');

    releaseLate();
    await expect(slow).resolves.toEqual({ ok: 'https://api.test/api/slow' });
    expect(calls.filter((c) => c.includes('auth/refresh'))).toHaveLength(1);
    expect(calls).toContain('https://api.test/api/slow Bearer new');
    expect(onAuthFailure).not.toHaveBeenCalled();
  });

  it('failed refresh logs out once, rejects every waiter and does not loop', async () => {
    const env = setup({ refreshStatus: 400 });
    const p1 = env.client.request('company');
    const p2 = env.client.request('company');
    await new Promise((r) => setTimeout(r, 0));
    env.releaseRefresh();

    await expect(p1).rejects.toBeInstanceOf(ApiError);
    await expect(p2).rejects.toMatchObject({ status: 401 });

    expect(env.onAuthFailure).toHaveBeenCalledTimes(1);
    expect(env.refreshCalls()).toHaveLength(1);
    expect(env.calls).toHaveLength(3); // 2 originais + 1 refresh, nenhum retry
    expect(env.getToken()).toBeNull();

    // Depois do logout, um novo 401 não dispara refresh.
    await expect(env.client.request('company')).rejects.toMatchObject({ status: 401 });
    expect(env.refreshCalls()).toHaveLength(1);
  });

  it('network failure during refresh rejects all waiters without logging out (decision)', async () => {
    const env = setup({ refreshNetworkError: true });
    const p1 = env.client.request('company');
    const p2 = env.client.request('company');
    await new Promise((r) => setTimeout(r, 0));
    env.releaseRefresh();

    await expect(p1).rejects.toMatchObject({ status: 0 });
    await expect(p2).rejects.toMatchObject({ status: 0 });
    expect(env.onAuthFailure).not.toHaveBeenCalled();
    expect(env.refreshCalls()).toHaveLength(1);
    expect(env.calls).toHaveLength(3); // 2 originais + 1 refresh, nenhum retry
    expect(env.getToken()).toBe('old');
  });

  it('does not retry when the refresh returns the same token', async () => {
    const env = setup({ refreshToken: 'old' });
    env.releaseRefresh();
    await expect(env.client.request('company')).rejects.toMatchObject({ status: 401 });
    expect(env.refreshCalls()).toHaveLength(1);
    expect(env.calls).toHaveLength(2);
  });

  it('retries at most once: a second 401 surfaces as an error', async () => {
    const env = setup({ alwaysUnauthorized: true });
    env.releaseRefresh();
    await expect(env.client.request('company')).rejects.toMatchObject({ status: 401 });
    expect(env.refreshCalls()).toHaveLength(1);
    expect(env.calls).toHaveLength(3); // original + refresh + 1 retry
    expect(env.onAuthFailure).not.toHaveBeenCalled();
  });

  it('sends Bearer, JSON body and skips auth for auth:false requests', async () => {
    const env = setup();
    env.releaseRefresh();
    const fetchCalls = env.calls;
    await expect(
      env.client.request('auth/login', { method: 'POST', body: { email: 'a', password: 'b' }, auth: false }),
    ).rejects.toMatchObject({ status: 401 });
    expect(authHeader(fetchCalls[0].init)).toBeUndefined();
    expect((fetchCalls[0].init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(env.refreshCalls()).toHaveLength(0);
  });
});
