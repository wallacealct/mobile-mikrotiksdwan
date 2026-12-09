// Leitura e validação do QR de login exibido no painel (aba "Login App").
// Formato: alertmonitor://qr-login?v=1&api=<url da API codificada>&code=<43 chars base64url>
//
// Segurança: o QR vem de fora e não é confiável. O app só extrai o `code` e SEMPRE fala com a
// própria API (getApiUrl). O campo `api` só serve para recusar QR de outro servidor, nunca para
// escolher o destino da requisição.

/** Texto lido não tem o formato esperado. */
export class QrInvalidError extends Error {
  constructor() {
    super('Invalid login QR');
    this.name = 'QrInvalidError';
  }
}

/** QR válido, mas emitido para outro servidor de API. */
export class QrWrongServerError extends Error {
  constructor() {
    super('Login QR is for another server');
    this.name = 'QrWrongServerError';
  }
}

const PREFIX = 'alertmonitor://qr-login?';
const CODE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const MAX_LENGTH = 1024;

/** `esquema://host[:porta]` em minúsculas, ou null se não for http(s). */
function originOf(url: string): string | null {
  const match = /^(https?):\/\/([^/?#\s]+)/i.exec(url.trim());
  return match ? `${match[1]}://${match[2]}`.toLowerCase() : null;
}

function parseQuery(query: string): Map<string, string> | null {
  const params = new Map<string, string>();
  for (const pair of query.split('&')) {
    if (pair === '') continue;
    const eq = pair.indexOf('=');
    if (eq <= 0) return null;
    try {
      const key = decodeURIComponent(pair.slice(0, eq));
      const value = decodeURIComponent(pair.slice(eq + 1));
      if (params.has(key)) return null; // parâmetro repetido é ambíguo
      params.set(key, value);
    } catch {
      return null;
    }
  }
  return params;
}

/**
 * Valida o texto lido da câmera e devolve o código de uso único.
 * Lança QrInvalidError (formato) ou QrWrongServerError (outro servidor).
 */
export function parseLoginQr(raw: unknown, apiUrl: string): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_LENGTH) {
    throw new QrInvalidError();
  }
  if (!raw.startsWith(PREFIX)) throw new QrInvalidError();

  const params = parseQuery(raw.slice(PREFIX.length));
  if (!params || params.get('v') !== '1') throw new QrInvalidError();

  const code = params.get('code');
  if (!code || !CODE_PATTERN.test(code)) throw new QrInvalidError();

  const qrOrigin = originOf(params.get('api') ?? '');
  if (!qrOrigin) throw new QrInvalidError();
  if (qrOrigin !== originOf(apiUrl)) throw new QrWrongServerError();

  return code;
}
