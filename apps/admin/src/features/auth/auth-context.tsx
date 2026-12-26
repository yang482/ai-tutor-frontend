import {
  ApiError,
  createAuthApi,
  createWebLogout,
  type AccountProfile,
  type AuthTokens,
} from '@ai-tutor/api';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import { adminApiBaseUrl } from '@/shared/config';
import { queryClient } from '@/shared/query-client';

const api = createAuthApi({ baseUrl: adminApiBaseUrl, web: true });
const webLogout = createWebLogout('aitutor.admin-logout-pending', (signal) =>
  api.logout(undefined, signal),
);

interface AdminSession {
  tokens: AuthTokens;
  profile: AccountProfile;
}

interface AuthContextValue {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  profile: AccountProfile | null;
  login(loginId: string, password: string): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  logout(): Promise<void>;
  /** The server has not confirmed the last logout, so its cookie may still be valid. */
  logoutPending: boolean;
  retryLogout(): Promise<void>;
  withAccessToken<T>(request: (token: string) => Promise<T>): Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<AdminSession | null | undefined>(undefined);
  const current = useRef<AdminSession | null>(null);
  const refreshPromise = useRef<Promise<AdminSession | null> | null>(null);
  /** Lets a logout cut off a refresh that the server does not answer. */
  const refreshAbort = useRef<AbortController | null>(null);
  const changingSession = useRef(false);
  const [logoutPending, setLogoutPending] = useState(false);

  const clearSession = useCallback(() => {
    current.current = null;
    queryClient.clear();
    setSession(null);
  }, []);

  const acceptSession = useCallback(async (tokens: AuthTokens, signal?: AbortSignal) => {
    const profile = await api.me(tokens.accessToken, signal);
    if (profile.role !== 'ADMIN') {
      throw new ApiError(403, null);
    }
    if (current.current && current.current.profile.id !== profile.id) {
      queryClient.clear();
    }
    const next = { tokens, profile };
    current.current = next;
    setSession(next);
    return next;
  }, []);

  const refresh = useCallback(async () => {
    if (changingSession.current) {
      return null;
    }
    if (refreshPromise.current) {
      return refreshPromise.current;
    }
    const { signal } = (refreshAbort.current = new AbortController());
    refreshPromise.current = (async () => {
      if (webLogout.isPending()) {
        setLogoutPending(!(await webLogout.run()));
        clearSession();
        return null;
      }
      try {
        return await acceptSession(await api.refresh(undefined, signal), signal);
      } catch (error) {
        if (!current.current || (error instanceof ApiError && [401, 403].includes(error.status))) {
          clearSession();
        }
        return null;
      }
    })().finally(() => {
      refreshPromise.current = null;
    });
    return refreshPromise.current;
  }, [acceptSession, clearSession]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const expiresAt = session?.tokens.expiresAt;
  useEffect(() => {
    if (!expiresAt) {
      return;
    }
    const delay = Date.parse(expiresAt) - Date.now() - 60_000;
    if (Number.isFinite(delay) && delay > 0) {
      const timer = setTimeout(() => void refresh(), delay);
      return () => clearTimeout(timer);
    }
  }, [expiresAt, refresh]);

  const withAccessToken = useCallback(
    async <T,>(request: (token: string) => Promise<T>) => {
      const session = current.current;
      if (!session) {
        throw new ApiError(401, null);
      }
      try {
        return await request(session.tokens.accessToken);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) {
          throw error;
        }
        const renewed = current.current === session ? await refresh() : current.current;
        if (!renewed) {
          throw error;
        }
        return await request(renewed.tokens.accessToken);
      }
    },
    [refresh],
  );

  const value: AuthContextValue = {
    status: session === undefined ? 'loading' : session ? 'authenticated' : 'unauthenticated',
    profile: session?.profile ?? null,
    async login(loginId, password) {
      changingSession.current = true;
      try {
        await refreshPromise.current;
        const tokens = await api.login(loginId, password);
        webLogout.clear();
        setLogoutPending(false);
        try {
          await acceptSession(tokens);
        } catch (error) {
          setLogoutPending(!(await webLogout.run()));
          clearSession();
          throw error;
        }
      } finally {
        changingSession.current = false;
      }
    },
    withAccessToken,
    async changePassword(currentPassword, newPassword) {
      await withAccessToken((token) => api.changePassword(token, currentPassword, newPassword));
      changingSession.current = true;
      try {
        await refreshPromise.current;
        clearSession();
      } finally {
        changingSession.current = false;
      }
    },
    async logout() {
      changingSession.current = true;
      try {
        refreshAbort.current?.abort();
        await refreshPromise.current;
        setLogoutPending(!(await webLogout.run()));
      } finally {
        clearSession();
        changingSession.current = false;
      }
    },
    logoutPending,
    async retryLogout() {
      // Nothing to do when another tab has finished it or signed in again.
      setLogoutPending(webLogout.isPending() && !(await webLogout.run()));
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return auth;
}
