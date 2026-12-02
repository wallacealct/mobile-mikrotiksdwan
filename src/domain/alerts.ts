// Regras de domínio dos alertas, espelhando public/assets/js/monitor.js do PWA.
import type { ThemeColors } from '@/theme/tokens';

export type AlertCategory = 'hardware' | 'connectivity' | 'inventory';

export type Alert = {
  id: number | string;
  status: number | string;
  read: number | string;
  type: number | string;
  category: string | null;
  date_start: string | null;
  description: string | null;
  device_name: string | null;
  device_id: number | string | null;
  interface: string | null;
  company_id: number | string | null;
  company_name: string | null;
};

/** Tipos de alerta (campo `type`). */
export const AlertType = {
  DeviceOffline: 1,
  DeviceCreated: 2,
  DeviceDeleted: 3,
  ConcentratorOffline: 4,
  VpnClientOffline: 5,
  Cpu: 6,
  Disk: 7,
  Memory: 8,
  LinkOnline: 9,
  LinkCreated: 10,
  LinkOffline: 11,
  LinkDegraded: 12,
  Temperature: 13,
} as const;

/** Subtipos (tipos) que pertencem a cada categoria. */
export const SUBTYPES_BY_CATEGORY: Record<AlertCategory, readonly number[]> = {
  hardware: [6, 7, 8, 13],
  connectivity: [1, 4, 5, 9, 10, 11, 12],
  inventory: [2, 3],
};

export function getSubtypesForCategories(categories: readonly AlertCategory[]): number[] {
  const all = categories.length > 0 ? categories : (Object.keys(SUBTYPES_BY_CATEGORY) as AlertCategory[]);
  return all.flatMap((category) => SUBTYPES_BY_CATEGORY[category]).sort((a, b) => a - b);
}

export function normalizeCategory(category: string | null | undefined): AlertCategory | null {
  const value = category ? String(category).toLowerCase().trim() : '';
  return value === 'hardware' || value === 'connectivity' || value === 'inventory' ? value : null;
}

/** Cor da faixa lateral do card por categoria. */
export function getCategoryColor(category: string | null | undefined, colors: ThemeColors): string {
  switch (normalizeCategory(category)) {
    case 'connectivity':
      return colors.danger;
    case 'hardware':
      return colors.warning;
    case 'inventory':
      return colors.info;
    default:
      return colors.neutral;
  }
}

export function getCategoryLabelKey(category: string | null | undefined): string {
  const normalized = normalizeCategory(category);
  return normalized ? `categories.${normalized}` : 'categories.unknown';
}

type Translate = (key: string) => string;

/**
 * Título único do alerta (mesma regra do getAlertTitle do PWA).
 * Sem device_name e com description → usa a description.
 */
export function getAlertTitle(alert: Partial<Alert> | null | undefined, t: Translate): string {
  const a = alert ?? {};
  const name = a.device_name ? `"${a.device_name}"` : '';
  const iface = a.interface ? ` (${a.interface})` : '';
  const device = t('alertTypes.device');
  const join = (...parts: string[]) =>
    parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

  if (!a.device_name && a.description) {
    return String(a.description);
  }

  switch (Number(a.type)) {
    case 1:
      return join(device, name, t('alertTypes.isOffline'));
    case 2:
      return join(device, name, t('alertTypes.created'));
    case 3:
      return join(device, name, t('alertTypes.deleted'));
    case 4:
      return join(t('alertTypes.concentratorVPN'), name, t('alertTypes.isOffline'));
    case 5:
      return join(t('alertTypes.vpnClient'), name, t('alertTypes.isOffline'));
    case 6:
      return join(device, name, t('alertTypes.cpuReach80'));
    case 7:
      return join(device, name, t('alertTypes.diskReach80'));
    case 8:
      return join(device, name, t('alertTypes.memoryReach80'));
    case 9:
      return join(t('alertTypes.linkOnline'), name) + iface;
    case 10:
      return join(t('alertTypes.linkCreated'), name) + iface;
    case 11:
      return join(t('alertTypes.linkOffline'), name) + iface;
    case 12:
      return join(t('alertTypes.linkDegraded'), t('alertTypes.onTheDevice'), name) + iface;
    case 13:
      return join(device, name, t('alertTypes.tempReach60'));
    default:
      return a.description ? String(a.description) : join(t('alertTypes.unknownAlert'), name);
  }
}

export function isActive(alert: Pick<Alert, 'status'>): boolean {
  return Number(alert.status) === 1;
}

export function isDismissed(alert: Pick<Alert, 'read'>): boolean {
  return Number(alert.read) === 1;
}

/**
 * A API devolve `date_start` em UTC no formato "YYYY-MM-DD HH:mm:ss" (o PWA acrescenta "Z").
 * Faz o parse manual para não depender do parser de datas do Hermes.
 */
export function parseApiDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String(value).trim());
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  const date = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s ?? 0)));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Data formatada no fuso e no idioma do aparelho. */
export function formatAlertDate(value: string | null | undefined, locale: string): string {
  const date = parseApiDate(value);
  if (!date) return value ?? '';
  try {
    return date.toLocaleString(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return date.toISOString();
  }
}

/** Mais recentes primeiro. */
export function sortAlertsByDateDesc<T extends Pick<Alert, 'date_start' | 'id'>>(alerts: T[]): T[] {
  return [...alerts].sort((a, b) => {
    const da = parseApiDate(a.date_start)?.getTime() ?? 0;
    const db = parseApiDate(b.date_start)?.getTime() ?? 0;
    if (db !== da) return db - da;
    // Desempate estável por id; funciona com id numérico ou UUID.
    return String(b.id).localeCompare(String(a.id), undefined, { numeric: true });
  });
}
