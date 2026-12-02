// Preferências da lista de alertas: filtros, intervalo do polling e som.
import { parseFilters, serializeFilters, type AlertFilters } from '@/domain/filters';

import { getPref, setPref } from './storage';

/** Mesmas opções do <select id="refreshTime"> do PWA (monitor/warnings.blade.php). */
export const POLL_INTERVAL_OPTIONS = [30_000, 60_000, 300_000, 600_000, 900_000] as const;
export type PollInterval = (typeof POLL_INTERVAL_OPTIONS)[number];
export const DEFAULT_POLL_INTERVAL: PollInterval = 30_000;

const KEYS = {
  filters: 'alertFilters',
  pollInterval: 'pollInterval',
  sound: 'alertSound',
} as const;

/** Valor salvo fora da lista → padrão (o PWA também descarta opção inválida). */
export function parsePollInterval(raw: string | null): PollInterval {
  const n = Number(raw);
  return (POLL_INTERVAL_OPTIONS as readonly number[]).includes(n) ? (n as PollInterval) : DEFAULT_POLL_INTERVAL;
}

/** Ligado por padrão, como o `monitorAudio` do PWA ('off' desliga). */
export function parseSoundEnabled(raw: string | null): boolean {
  return raw !== 'off';
}

export type AlertPrefs = {
  filters: AlertFilters;
  pollInterval: PollInterval;
  soundEnabled: boolean;
};

export async function loadAlertPrefs(): Promise<AlertPrefs> {
  const [filters, pollInterval, sound] = await Promise.all([
    getPref(KEYS.filters),
    getPref(KEYS.pollInterval),
    getPref(KEYS.sound),
  ]);
  return {
    filters: parseFilters(filters),
    pollInterval: parsePollInterval(pollInterval),
    soundEnabled: parseSoundEnabled(sound),
  };
}

export function saveFilters(filters: AlertFilters): Promise<void> {
  return setPref(KEYS.filters, serializeFilters(filters));
}

export function savePollInterval(value: PollInterval): Promise<void> {
  return setPref(KEYS.pollInterval, String(value));
}

export function saveSoundEnabled(enabled: boolean): Promise<void> {
  return setPref(KEYS.sound, enabled ? 'on' : 'off');
}
