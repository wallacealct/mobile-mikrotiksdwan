import Constants from 'expo-constants';

import { sessionFromLoginData, sessionStore, type Session } from '@/auth/session';
import type { Alert } from '@/domain/alerts';

import { ApiError, createApiClient, type ApiClient } from './client';

const DEFAULT_API_URL = 'https://api-region1.mikrotiksdwan.com/api/';

export function getApiUrl(): string {
  const url = (Constants.expoConfig?.extra as { apiUrl?: unknown } | undefined)?.apiUrl;
  return typeof url === 'string' && url !== '' ? url : DEFAULT_API_URL;
}

export const api: ApiClient = createApiClient({
  baseUrl: getApiUrl(),
  getToken: () => sessionStore.getToken(),
  setToken: (token) => sessionStore.setToken(token),
  onAuthFailure: () => sessionStore.clear(),
});

type DataEnvelope<T> = { data?: T; message?: string };

export type Company = { id: string; name: string };

/**
 * POST auth/app-login/exchange: troca o código do QR (uso único, 90 s) por uma sessão.
 * Rota pública na API. Guarda só os campos da whitelist de `sessionFromLoginData`.
 */
export async function loginWithCode(code: string): Promise<Session> {
  const res = await api.request<DataEnvelope<unknown>>('auth/app-login/exchange', {
    method: 'POST',
    body: { code },
    auth: false,
  });
  const session = sessionFromLoginData(res?.data);
  if (!session) {
    throw new ApiError(500, null);
  }
  return session;
}

/** GET auth/logout. Melhor esforço: a sessão local é limpa de qualquer forma. */
export async function logout(): Promise<void> {
  await api.request('auth/logout', { method: 'GET' });
}

export type PushDeviceInput = {
  token: string;
  platform: 'android' | 'ios';
  locale: 'pt-BR' | 'en' | 'es';
  appVersion?: string;
  enabled: boolean;
};

/** POST push/devices: upsert pelo token (a API reassocia ao usuário atual). */
export async function registerPushDevice(input: PushDeviceInput): Promise<void> {
  await api.request('push/devices', {
    method: 'POST',
    body: {
      token: input.token,
      platform: input.platform,
      locale: input.locale,
      app_version: input.appVersion,
      enabled: input.enabled,
    },
  });
}

/** DELETE push/devices: a API só apaga se o token for do usuário autenticado. */
export async function unregisterPushDevice(token: string): Promise<void> {
  await api.request('push/devices', { method: 'DELETE', body: { token } });
}

export async function getCompanies(): Promise<Company[]> {
  const res = await api.request<DataEnvelope<unknown[]>>('company');
  const list = Array.isArray(res?.data) ? res.data : [];
  return list
    .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object')
    // O id da empresa é UUID (string). Nunca converter para número (viraria NaN).
    .map((c) => ({ id: String(c.id ?? '').trim(), name: typeof c.name === 'string' ? c.name : String(c.id) }))
    .filter((c) => c.id !== '');
}

/** POST notification/company. Devolve só os alertas com status == 1 (ativos ou dispensados). */
export async function getAlerts(companyIds: readonly string[]): Promise<Alert[]> {
  if (companyIds.length === 0) return [];
  const res = await api.request<DataEnvelope<Alert[]>>('notification/company', {
    method: 'POST',
    body: { companies: companyIds },
  });
  const list = Array.isArray(res?.data) ? res.data : [];
  return list.filter((a) => a && Number(a.status) === 1);
}

export async function dismissAlert(id: number | string): Promise<void> {
  await api.request(`notification/read/${encodeURIComponent(String(id))}`, {
    method: 'PUT',
    body: {},
  });
}

export async function restoreAlert(id: number | string): Promise<void> {
  await api.request(`notification/unread/${encodeURIComponent(String(id))}`, {
    method: 'PUT',
    body: {},
  });
}
