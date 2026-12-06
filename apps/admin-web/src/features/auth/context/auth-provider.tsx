import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { authService } from '../services/auth.service';
import type { AdminUser } from '../types/auth.types';
import { AuthContext } from './auth-context';
import type { AuthContextValue, AuthStatus } from './auth-context';
import {
  setAccessToken,
  setSessionExpiredHandler,
} from '../../../lib/api-client';

let restorePromise: Promise<{ token: string; user: AdminUser } | null> | null =
  null;

function restoreSessionOnce(): Promise<{ token: string; user: AdminUser } | null> {
  if (!restorePromise) {
    restorePromise = authService
      .refresh()
      .then(async ({ accessToken }) => {
        setAccessToken(accessToken);
        const user = await authService.currentUser();
        return { token: accessToken, user };
      })
      .catch(() => {
        setAccessToken(null);
        return null;
      })
      .finally(() => {
        restorePromise = null;
      });
  }
  return restorePromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [accessTokenState, setAccessTokenState] = useState<string | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const expireSession = useCallback(() => {
    setAccessToken(null);
    setAccessTokenState(null);
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  useEffect(() => {
    let active = true;
    setSessionExpiredHandler(expireSession);
    void restoreSessionOnce().then((session) => {
      if (!active) return;
      if (session) {
        setAccessToken(session.token);
        setAccessTokenState(session.token);
        setUser(session.user);
        setStatus('authenticated');
      } else {
        expireSession();
      }
    });

    return () => {
      active = false;
      setSessionExpiredHandler(() => undefined);
    };
  }, [expireSession]);

  const login = useCallback(async (email: string, password: string) => {
    const session = await authService.login(email, password);
    setAccessToken(session.accessToken);
    setAccessTokenState(session.accessToken);
    setUser(session.user);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      expireSession();
    }
  }, [expireSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      accessToken: accessTokenState,
      status,
      login,
      logout,
    }),
    [user, accessTokenState, status, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
