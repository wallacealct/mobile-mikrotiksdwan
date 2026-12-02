import AsyncStorage from '@react-native-async-storage/async-storage';

// Preferências não sensíveis (tema, idioma). Token/sessão ficam no SecureStore.
export async function getPref(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(`pref:${key}`);
  } catch {
    return null;
  }
}

export async function setPref(key: string, value: string | null): Promise<void> {
  try {
    if (value === null) {
      await AsyncStorage.removeItem(`pref:${key}`);
    } else {
      await AsyncStorage.setItem(`pref:${key}`, value);
    }
  } catch {
    // preferência é conveniência: falhar em silêncio
  }
}
