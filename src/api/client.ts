// Cliente HTTP da API REST (JWT próprio).
//
// Refresh SINGLE-FLIGHT: a API ROTACIONA o token em `auth/refresh`, então dois refresh
// em paralelo derrubam a sessão (o segundo usa um token que já deixou de existir).
// Regras:
//  - todas as requisições que recebem 401 esperam a MESMA promise de refresh;
//  - se o token atual já mudou desde o envio (outro refresh terminou), reaproveita-o sem novo refresh;
//  - no máximo 1 retry por requisição, e só se veio um token novo e diferente;
//  - refresh recusado pela API → limpa a sessão e dispara logout (uma vez).

export class ApiError extends Error {
  readonly status: number;
  readonly apiMessage: string | null;
  readonly body: unknown;

  constructor(status: number, apiMessage: string | null, body?: unknown) {
    super(apiMessage ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.apiMessage = apiMessage;
    this.body = body;
  }

  /** Falha de rede/timeout (sem resposta HTTP). */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  /** Envia o Bearer e trata 401 com refresh. Padrão: true. */
  auth?: boolean;
};

export type ApiClientConfig = {
  baseUrl: string;
  getToken: () => string | null;
  setToken: (token: string) => void | Promise<void>;
  /** Chamado quando o refresh falha: deve limpar a sessão e levar ao login. */
  onAuthFailure: () => void | Promise<void>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export type ApiClient = {
  request<T = unknown>(path: string, options?: RequestOptions): Promise<T>;
};

function extractMessage(body: unknown): string | null {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>;
    const msg = b.message ?? b.msn;
    if (typeof msg === 'string' && msg.trim() !== '') return msg;
  }
  return null;
}

export function createApiClient(config: ApiClientConfig): ApiClient {
  const fetchImpl = config.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const timeoutMs = config.timeoutMs ?? 20000;
  const baseUrl = config.baseUrl.endsWith('/') ? config.baseUrl : `${config.baseUrl}/`;

  let refreshPromise: Promise<string> | null = null;

  async function rawFetch(path: string, method: HttpMethod, body: unknown, token: string | null) {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      return await fetchImpl(`${baseUrl}${path.replace(/^\//, '')}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller?.signal,
      });
    } catch {
      throw new ApiError(0, null);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function readBody(res: Response): Promise<unknown> {
    try {
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    } catch {
      return null;
    }
  }

  async function toResult<T>(res: Response): Promise<T> {
    const body = await readBody(res);
    if (!res.ok) {
      throw new ApiError(res.status, extractMessage(body), body);
    }
    return body as T;
  }

  async function doRefresh(currentToken: string): Promise<string> {
    // Igual ao PWA: body {token}, sem Authorization. Falha de rede (ApiError status 0)
    // sobe sem derrubar a sessão: o token pode continuar válido.
    const res = await rawFetch('auth/refresh', 'POST', { token: currentToken }, null);

    const body = await readBody(res);
    const data = (body as { data?: { token?: unknown } } | null)?.data;
    const newToken = typeof data?.token === 'string' ? data.token : '';

    if (!res.ok || !newToken) {
      await config.onAuthFailure();
      throw new ApiError(401, extractMessage(body), body);
    }

    await config.setToken(newToken);
    return newToken;
  }

  /** Devolve um token válido para repetir a requisição que foi enviada com `sentToken`. */
  async function getRefreshedToken(sentToken: string | null): Promise<string | null> {
    const current = config.getToken();
    if (!current) return null;
    // Outro refresh já trocou o token enquanto esta requisição estava em voo.
    if (current !== sentToken) return current;

    if (!refreshPromise) {
      refreshPromise = doRefresh(current).finally(() => {
        refreshPromise = null;
      });
    }
    return refreshPromise;
  }

  async function request<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const auth = options.auth ?? true;
    const sentToken = auth ? config.getToken() : null;

    const res = await rawFetch(path, method, options.body, sentToken);
    if (res.status !== 401 || !auth) {
      return toResult<T>(res);
    }

    // Se um refresh estiver em andamento, esta requisição espera por ele.
    const newToken = await getRefreshedToken(sentToken);
    if (!newToken || newToken === sentToken) {
      return toResult<T>(res);
    }

    // Único retry. Um novo 401 aqui sobe como erro (sem loop).
    const retry = await rawFetch(path, method, options.body, newToken);
    return toResult<T>(retry);
  }

  return { request };
}
