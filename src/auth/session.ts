// Sessão do usuário: memória + SecureStore (Keychain/Keystore).
// Na web o SecureStore não existe: usa localStorage só para o preview de desenvolvimento.
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type Session = {
  id: string;
  name: string;
  email: string;
  profile_id: number | null;
  company_id: string | null;
  company_name: string | null;
  token: string;
};

const STORAGE_KEY = 'alertmonitor.session';

type Listener = (session: Session | null) => void;

let current: Session | null = null;
const listeners = new Set<Listener>();

const webStorage = {
  get(): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    } catch {
      return null;
    }
  },
  set(value: string | null) {
    try {
      if (typeof localStorage === 'undefined') return;
      if (value === null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // armazenamento indisponível: fica só em memória
    }
  },
};

async function persist(session: Session | null): Promise<void> {
  const value = session ? JSON.stringify(session) : null;
  if (Platform.OS === 'web') {
    webStorage.set(value);
    return;
  }
  try {
    if (value === null) await SecureStore.deleteItemAsync(STORAGE_KEY);
    else await SecureStore.setItemAsync(STORAGE_KEY, value);
  } catch {
    // mantém a sessão em memória mesmo se o Keychain falhar
  }
}

function emit() {
  listeners.forEach((listener) => listener(current));
}

function toNumberOrNull(value: unknown): number | null {
  const n = Number(value);
  return value === null || value === undefined || value === '' || Number.isNaN(n) ? null : n;
}

/** Ids de usuário/empresa são UUIDs (texto); aceita número legado e devolve sempre texto. */
function toIdOrNull(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const s = String(value).trim();
  return s === '' ? null : s;
}

/**
 * Monta a sessão a partir da resposta do login com uma lista FECHADA de campos.
 * Nunca espalhar `data`: a resposta traz two_factor_secret e two_factor_recovery_codes.
 */
export function sessionFromLoginData(data: unknown): Session | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (typeof d.token !== 'string' || d.token === '') return null;
  return {
    id: toIdOrNull(d.id) ?? '',
    name: typeof d.name === 'string' ? d.name : '',
    email: typeof d.email === 'string' ? d.email : '',
    profile_id: toNumberOrNull(d.profile_id),
    company_id: toIdOrNull(d.company_id),
    company_name: typeof d.company_name === 'string' ? d.company_name : null,
    token: d.token,
  };
}

/**
 * Perfis que conseguem usar o monitor. Na API, o `GET company` (CompanyService::index)
 * devolve 401 para qualquer perfil fora de 2 (dono), 3 e 4 (usuários vinculados),
 * então os outros perfis não teriam nenhuma empresa para ver.
 */
export const MONITOR_PROFILES: readonly number[] = [2, 3, 4];

export function canUseMonitor(profileId: number | null): boolean {
  return profileId !== null && MONITOR_PROFILES.includes(profileId);
}

/** Login válido, mas o perfil não tem acesso ao monitor. */
export class MonitorAccessError extends Error {
  constructor() {
    super('Profile without access to the monitor');
    this.name = 'MonitorAccessError';
  }
}

export const sessionStore = {
  get(): Session | null {
    return current;
  },

  getToken(): string | null {
    return current?.token ?? null;
  },

  async load(): Promise<Session | null> {
    let raw: string | null = null;
    if (Platform.OS === 'web') {
      raw = webStorage.get();
    } else {
      try {
        raw = await SecureStore.getItemAsync(STORAGE_KEY);
      } catch {
        raw = null;
      }
    }
    current = raw ? sessionFromLoginData(safeParse(raw)) : null;
    emit();
    return current;
  },

  async set(session: Session): Promise<void> {
    current = session;
    emit();
    await persist(session);
  },

  async setToken(token: string): Promise<void> {
    if (!current) return;
    current = { ...current, token };
    emit();
    await persist(current);
  },

  async clear(): Promise<void> {
    current = null;
    emit();
    await persist(null);
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
