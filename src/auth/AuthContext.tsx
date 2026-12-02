import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { ApiError } from '@/api/client';
import * as endpoints from '@/api/endpoints';
import { registerForPush, unregisterPush } from '@/push/register';
import { canUseMonitor, MonitorAccessError, sessionStore, type Session } from '@/auth/session';

type AuthStatus = 'loading' | 'signedIn' | 'signedOut';

type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Chave i18n para um erro de login (nunca mostra o texto cru da API). */
export function loginErrorKey(error: unknown): string {
  if (error instanceof MonitorAccessError) return 'auth.profileNotAllowed';
  if (error instanceof ApiError) {
    if (error.isNetworkError) return 'auth.networkError';
    if (error.status === 400 || error.status === 401 || error.status === 422) {
      return 'auth.invalidCredentials';
    }
  }
  return 'auth.loginFailed';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(sessionStore.get());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // Também recebe o logout disparado pelo cliente quando o refresh falha.
    const unsubscribe = sessionStore.subscribe((next) => {
      setSession(next);
      if (!next) queryClient.clear();
    });
    sessionStore
      .load()
      .then((restored) => {
        // Sessão restaurada: reenvia o token (atualiza last_seen_at e o idioma na API).
        if (restored) void registerForPush();
      })
      .finally(() => setLoaded(true));
    return unsubscribe;
  }, [queryClient]);

  const login = useCallback(async (email: string, password: string) => {
    const next = await endpoints.login(email.trim(), password);
    // Sem isto, o GET company daria 401, o cliente faria um refresh à toa e a tela
    // mostraria um erro genérico. Não guarda a sessão.
    if (!canUseMonitor(next.profile_id)) throw new MonitorAccessError();
    await sessionStore.set(next);
    // Sem await: pedir permissão de notificação não pode atrasar nem derrubar o login.
    void registerForPush();
  }, []);

  const logout = useCallback(async () => {
    // Antes do logout da API: depois dele o JWT não vale mais para o DELETE.
    await unregisterPush();
    try {
      await endpoints.logout();
    } catch {
      // sem rede ou token já inválido: a sessão local é limpa de qualquer jeito
    }
    await sessionStore.clear();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: !loaded ? 'loading' : session ? 'signedIn' : 'signedOut',
      session,
      login,
      logout,
    }),
    [loaded, session, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
