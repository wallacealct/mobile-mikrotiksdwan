// Registro do token de push (Expo Push Service) na API. Tudo aqui é "melhor esforço":
// qualquer guarda que falhe devolve null/false e nunca lança, para não quebrar login/logout.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import * as endpoints from '@/api/endpoints';
import i18n, { getSystemLanguage } from '@/i18n';
import { getPref, setPref } from '@/prefs/storage';

/** Mesmo nome que a API envia em `channelId` (PushNotificationService). */
export const ALERTS_CHANNEL_ID = 'alerts';

const KEYS = { token: 'pushToken', enabled: 'pushEnabled' } as const;

export function getProjectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: unknown } } | undefined;
  const id = extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  return typeof id === 'string' && id !== '' ? id : null;
}

export async function isPushEnabled(): Promise<boolean> {
  return (await getPref(KEYS.enabled)) !== 'off';
}

export async function savePushEnabled(enabled: boolean): Promise<void> {
  await setPref(KEYS.enabled, enabled ? 'on' : 'off');
}

/** Idioma do push: preferência salva; `system`/ausente → idioma do aparelho. */
async function currentLocale(): Promise<'pt-BR' | 'en' | 'es'> {
  const saved = await getPref('language');
  const language = saved && saved !== 'system' ? saved : getSystemLanguage();
  if (language.startsWith('pt')) return 'pt-BR';
  if (language.startsWith('es')) return 'es';
  return 'en';
}

/**
 * Caminho "desligado": NUNCA pede permissão nem obtém token. Só atualiza `enabled:false` na API
 * se este aparelho já foi registrado (há token salvo); caso contrário não há nada a desativar.
 */
async function syncDisabled(): Promise<null> {
  try {
    const token = await getPref(KEYS.token);
    if (!token) return null;
    await endpoints.registerPushDevice({
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      locale: await currentLocale(),
      appVersion: Constants.expoConfig?.version,
      enabled: false,
    });
  } catch {
    // sem rede: a preferência local fica salva e é reenviada no próximo registro
  }
  return null;
}

export async function setPushEnabled(enabled: boolean): Promise<void> {
  await savePushEnabled(enabled);
  await registerForPush();
}

/**
 * Pede permissão, obtém o Expo push token e registra na API (upsert pelo token).
 * Devolve o token ou null quando algo impede (web, simulador, sem projectId, permissão negada,
 * Expo Go no Android...). O idioma (texto do push) vem da preferência salva.
 */
export async function registerForPush(): Promise<string | null> {
  try {
    if (Platform.OS === 'web' || !Device.isDevice) return null;
    if (!(await isPushEnabled())) return syncDisabled();
    const projectId = getProjectId();
    if (!projectId) return null;

    // No Android 13+, o canal precisa existir antes do pedido de permissão.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ALERTS_CHANNEL_ID, {
        name: i18n.t('push.channelName'),
        importance: AndroidImportance.HIGH,
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return null;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    if (!token) return null;

    await endpoints.registerPushDevice({
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      locale: await currentLocale(),
      appVersion: Constants.expoConfig?.version,
      enabled: await isPushEnabled(),
    });
    await setPref(KEYS.token, token);
    return token;
  } catch {
    return null;
  }
}

/** Remove o token deste aparelho da API. Chamar ANTES do logout (depois o JWT não vale mais). */
export async function unregisterPush(): Promise<void> {
  try {
    const token = await getPref(KEYS.token);
    if (!token) return;
    await endpoints.unregisterPushDevice(token);
    await setPref(KEYS.token, null);
  } catch {
    // sem rede ou token já inválido: a limpeza local acontece de qualquer jeito
  }
}
