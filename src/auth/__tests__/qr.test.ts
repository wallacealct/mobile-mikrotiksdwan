import { parseLoginQr, QrInvalidError, QrWrongServerError } from '../qr';

const API = 'https://api-region1.mikrotiksdwan.com/api/';
const CODE = 'Abc123_-Abc123_-Abc123_-Abc123_-Abc123_-Abc'; // 43 caracteres base64url

function qr(params: Record<string, string>): string {
  const query = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return `alertmonitor://qr-login?${query}`;
}

const valid = qr({ v: '1', api: API, code: CODE });

describe('parseLoginQr', () => {
  it('has a 43-char fixture', () => {
    expect(CODE).toHaveLength(43);
  });

  it('returns the code for a valid QR from the same server', () => {
    expect(parseLoginQr(valid, API)).toBe(CODE);
  });

  it('ignores case and a trailing path difference in the server URL', () => {
    const other = qr({ v: '1', api: 'HTTPS://API-REGION1.MIKROTIKSDWAN.COM/api', code: CODE });
    expect(parseLoginQr(other, API)).toBe(CODE);
  });

  it.each([
    ['non-string', 42],
    ['null', null],
    ['empty', ''],
    ['oversized', `alertmonitor://qr-login?${'a'.repeat(2000)}`],
    ['another scheme', 'https://example.com/?code=' + CODE],
    ['another host', valid.replace('qr-login', 'other')],
    ['wrong version', qr({ v: '2', api: API, code: CODE })],
    ['missing version', qr({ api: API, code: CODE })],
    ['short code', qr({ v: '1', api: API, code: CODE.slice(0, 42) })],
    ['long code', qr({ v: '1', api: API, code: CODE + 'A' })],
    ['invalid chars in code', qr({ v: '1', api: API, code: CODE.slice(0, 42) + '!' })],
    ['missing code', qr({ v: '1', api: API })],
    ['missing api', qr({ v: '1', code: CODE })],
    ['non-http api', qr({ v: '1', api: 'ftp://api-region1.mikrotiksdwan.com', code: CODE })],
    ['repeated param', `${valid}&code=${CODE}`],
    ['broken encoding', `${valid}&x=%E0%A4%A`],
  ])('rejects %s as invalid', (_name, raw) => {
    expect(() => parseLoginQr(raw, API)).toThrow(QrInvalidError);
  });

  it.each([
    ['another host', 'https://evil.example.com/api/'],
    ['lookalike subdomain', 'https://api-region1.mikrotiksdwan.com.evil.com/api/'],
    ['userinfo trick', 'https://api-region1.mikrotiksdwan.com@evil.com/api/'],
    ['http downgrade', 'http://api-region1.mikrotiksdwan.com/api/'],
    ['another port', 'https://api-region1.mikrotiksdwan.com:8443/api/'],
  ])('rejects a QR issued for %s as another server', (_name, api) => {
    expect(() => parseLoginQr(qr({ v: '1', api, code: CODE }), API)).toThrow(QrWrongServerError);
  });
});
