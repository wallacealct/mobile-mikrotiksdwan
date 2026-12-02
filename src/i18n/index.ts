import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { getPref, setPref } from '@/prefs/storage';

import en from './en.json';
import es from './es.json';
import ptBR from './pt-BR.json';

export const SUPPORTED_LANGUAGES = ['pt-BR', 'en', 'es'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export type LanguagePreference = Language | 'system';

/** Idioma do aparelho mapeado para um dos suportados (pt* → pt-BR, es* → es, resto → en). */
export function getSystemLanguage(): Language {
  try {
    const code = getLocales()[0]?.languageCode?.toLowerCase() ?? '';
    if (code === 'pt') return 'pt-BR';
    if (code === 'es') return 'es';
  } catch {
    // sem módulo nativo (ex.: testes): cai no inglês
  }
  return 'en';
}

i18n.use(initReactI18next).init({
  resources: {
    'pt-BR': { translation: ptBR },
    en: { translation: en },
    es: { translation: es },
  },
  lng: getSystemLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export async function loadLanguagePreference(): Promise<LanguagePreference> {
  const saved = await getPref('language');
  const pref: LanguagePreference =
    saved && (SUPPORTED_LANGUAGES as readonly string[]).includes(saved)
      ? (saved as Language)
      : 'system';
  await i18n.changeLanguage(pref === 'system' ? getSystemLanguage() : pref);
  return pref;
}

export async function setLanguagePreference(pref: LanguagePreference): Promise<void> {
  await setPref('language', pref === 'system' ? null : pref);
  await i18n.changeLanguage(pref === 'system' ? getSystemLanguage() : pref);
}

export default i18n;
