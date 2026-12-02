import en from '@/i18n/en.json';
import ptBR from '@/i18n/pt-BR.json';

import type { Alert } from '../alerts';
import { buildShareContent } from '../share';

function makeT(dict: Record<string, Record<string, string>>) {
  return (key: string) => {
    const [ns, k] = key.split('.');
    return dict[ns]?.[k] ?? key;
  };
}

const tEn = makeT(en as unknown as Record<string, Record<string, string>>);
const tPt = makeT(ptBR as unknown as Record<string, Record<string, string>>);

const alert: Alert = {
  id: 42,
  status: 1,
  read: 0,
  type: 1,
  category: 'connectivity',
  date_start: '2026-12-01 13:05:00',
  description: 'Ping timeout',
  device_name: 'RB-01',
  device_id: 7,
  interface: null,
  company_id: 10,
  company_name: 'ACME',
};

describe('buildShareContent', () => {
  it('builds the same lines as the PWA (en)', () => {
    const { title, message } = buildShareContent(alert, tEn, 'en');
    expect(title).toBe('Alert Details');
    const lines = message.split('\n');
    expect(lines[0]).toBe('Alert ID: 42');
    expect(lines[1]).toBe('Title: Device "RB-01" is offline');
    expect(lines[2]).toMatch(/^Start Date: .*2026/);
    expect(lines[3]).toBe('Company: ACME');
    expect(lines[4]).toBe('Category: Connectivity');
    expect(lines[5]).toBe('Description: Ping timeout');
    expect(lines[6]).toBe('');
    expect(lines[7]).toBe('Read more at: https://mikrotiksdwan.com');
    expect(lines).toHaveLength(8);
  });

  it('is translated (pt-BR)', () => {
    const { title, message } = buildShareContent(alert, tPt, 'pt-BR');
    expect(title).toBe('Detalhes do Alerta');
    expect(message).toContain('ID do Alerta: 42');
    expect(message).toContain('Categoria: Conectividade');
    expect(message).toContain('Saiba mais em: https://mikrotiksdwan.com');
  });

  it('omits the description when it equals the title and never prints "null"', () => {
    const noDevice = { ...alert, device_name: null, company_name: null };
    const { message } = buildShareContent(noDevice, tEn, 'en');
    expect(message).toContain('Title: Ping timeout');
    expect(message).not.toContain('Description:');
    expect(message).toContain('Company: \n');
    expect(message).not.toContain('null');
  });
});
