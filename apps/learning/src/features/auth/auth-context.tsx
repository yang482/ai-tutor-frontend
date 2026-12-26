import {
  ApiError,
  createAuthApi,
  createWebLogout,
  type AccountProfile,
  type AuthTokens,
  type RegistrationInput,
} from '@ai-tutor/api';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

import { learningAuthSession as session } from '@/shared/auth-session';
import { config } from '@/shared/config';
import { queryClient } from '@/shared/query-client';
import {
  clearRefreshToken,
  getRefreshToken,
  saveRefreshToken,
} from '@/shared/refresh-token-storage';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  profile: AccountProfile | null;
  home: '/' | '/learning' | '/parent';
  login(loginId: string, password: string): Promise<void>;
  register(input: RegistrationInput): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  logout(): Promise<void>;
  /** The server has not confirmed the last logout, so its cookie may still be valid. */
  logoutPending: boolean;
  retryLogout(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const web = Platform.OS === 'web';
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [accessExpiresAt, setAccessExpiresAt] = useState<string | null>(null);
  const refreshPromise = useRef<Promise<string | null> | null>(null);
  const profilePromise = useRef<Promise<void> | null>(null);
  /** Lets a logout cut off a refresh that the server does not answer. */
  const refreshAbort = useRef<AbortController | null>(null);
  const changingSession = useRef(false);
  const currentProfile = useRef<AccountProfile | null>(null);
  const [logoutPending, setLogoutPending] = useState(false);
  const api = useMemo(() => createAuthApi({ baseUrl: config.apiBaseUrl, web }), [web]);
  const webLogout = useMemo(
    () =>
      web
        ? createWebLogout('aitutor.logout-pending', (signal) => api.logout(undefined, signal))
        : null,
    [api, web],
  );

  const acceptProfile = useCallback((account: AccountProfile, token: string) => {
    if (account.role !== 'STUDENT' && account.role !== 'PARENT') {
      throw new ApiError(403, null);
    }
    const current = currentProfile.current;
    if (current && (current.id !== account.id || current.role !== account.role)) {
      session.reset();
      queryClient.clear();
    }
    session.setAccessToken(token);
    currentProfile.current = account;
    setProfile(account);
  }, []);

  const clearSession = useCallback(async () => {
    session.reset();
    currentProfile.current = null;
    setProfile(null);
    setAccessExpiresAt(null);
    queryClient.clear();
    await clearRefreshToken().catch(() => {});
    setStatus('unauthenticated');
  }, []);

  const startSession = useCallback(
    async (tokens: AuthTokens, signal?: AbortSignal) => {
      acceptProfile(await api.me(tokens.accessToken, signal), tokens.accessToken);
      setAccessExpiresAt(tokens.expiresAt);
      setStatus('authenticated');
      return tokens.accessToken;
    },
    [acceptProfile, api],
  );

  const refresh = useCallback(async () => {
    if (changingSession.current) {
      return null;
    }
    if (!refreshPromise.current) {
      const { signal } = (refreshAbort.current = new AbortController());
      refreshPromise.current = (async () => {
        if (webLogout?.isPending()) {
          setLogoutPending(!(await webLogout.run()));
          await clearSession();
          return null;
        }
        try {
          const stored = await getRefreshToken();
          if (!web && !stored) {
            await clearSession();
            return null;
          }
          const tokens = await api.refresh(stored ?? undefined, signal);
          // Native refresh rotates the stored credential even if the profile request fails.
          await saveRefreshToken(tokens.refreshToken ?? undefined);
          return await startSession(tokens, signal);
        } catch (error) {
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
            await clearSession();
          } else if (!session.getAccessToken()) {
            setStatus('unauthenticated');
          }
          return null;
        }
      })().finally(() => {
        refreshPromise.current = null;
      });
    }
    return refreshPromise.current;
  }, [api, clearSession, startSession, web, webLogout]);

  const recheckProfile = useCallback(
    async (token: string) => {
      if (changingSession.current || session.getAccessToken() !== token) {
        return;
      }
      if (!profilePromise.current) {
        profilePromise.current = (async () => {
          try {
            const account = await api.me(token);
            if (session.getAccessToken() !== token || changingSession.current) {
              return;
            }
            acceptProfile(account, token);
          } catch (error) {
            if (changingSession.current || session.getAccessToken() !== token) {
              return;
            }
            if (error instanceof ApiError && error.status === 401) {
              await refresh();
            } else if (error instanceof ApiError && error.status === 403) {
              await clearSession();
            }
          }
        })().finally(() => {
          profilePromise.current = null;
        });
      }
      await profilePromise.current;
    },
    [acceptProfile, api, clearSession, refresh],
  );

  useEffect(() => {
    const disconnect = session.connect(refresh, recheckProfile);
    void refresh();
    return disconnect;
  }, [recheckProfile, refresh]);

  useEffect(() => {
    if (status !== 'authenticated' || !accessExpiresAt) {
      return;
    }
    const refreshIn = Date.parse(accessExpiresAt) - Date.now() - 60_000;
    if (!Number.isFinite(refreshIn) || refreshIn <= 0) {
      return;
    }
    const timer = setTimeout(() => void refresh(), refreshIn);
    return () => clearTimeout(timer);
  }, [accessExpiresAt, refresh, status]);

  const home =
    profile?.role === 'STUDENT' ? '/learning' : profile?.role === 'PARENT' ? '/parent' : '/';

  const value: AuthContextValue = {
    status,
    profile,
    home,
    async login(loginId, password) {
      changingSession.current = true;
      try {
        await refreshPromise.current;
        const tokens = await api.login(loginId, password);
        webLogout?.clear();
        setLogoutPending(false);
        try {
          await saveRefreshToken(tokens.refreshToken ?? undefined);
          await startSession(tokens);
        } catch (error) {
          if (webLogout) {
            setLogoutPending(!(await webLogout.run()));
          } else {
            await api.logout(tokens.refreshToken ?? undefined).catch(() => {});
          }
          await clearSession();
          throw error;
        }
      } finally {
        changingSession.current = false;
      }
    },
    async register(input) {
      await api.register(input);
    },
    async changePassword(currentPassword, newPassword) {
      const change = (token: string) => api.changePassword(token, currentPassword, newPassword);
      const sentToken = session.getAccessToken();
      if (!sentToken) {
        throw new ApiError(401, null);
      }
      try {
        await change(sentToken);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) {
          throw error;
        }
        const renewed =
          session.getAccessToken() === sentToken ? await refresh() : session.getAccessToken();
        if (!renewed) {
          throw error;
        }
        await change(renewed);
      }
      changingSession.current = true;
      try {
        await refreshPromise.current;
        await clearSession();
      } finally {
        changingSession.current = false;
      }
    },
    async logout() {
      changingSession.current = true;
      try {
        refreshAbort.current?.abort();
        await refreshPromise.current;
        if (webLogout) {
          setLogoutPending(!(await webLogout.run()));
        } else {
          await api.logout((await getRefreshToken()) ?? undefined);
        }
      } finally {
        await clearSession();
        changingSession.current = false;
      }
    },
    logoutPending,
    async retryLogout() {
      // Nothing to do when another tab has finished it or signed in again.
      setLogoutPending(!!webLogout?.isPending() && !(await webLogout.run()));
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
