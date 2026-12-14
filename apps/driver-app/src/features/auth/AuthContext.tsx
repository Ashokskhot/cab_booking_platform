import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { apiClient, type ApiClient } from '@/services/api/apiClient';
import { authApi, createAuthApi } from '@/services/auth/authApi';
import { tokenStorage, type TokenStorage } from '@/services/auth/tokenStorage';
import { ApiClientError } from '@/types/api';
import type {
  AuthStatus,
  AuthUser,
  LoginRequest,
  MessageResponse,
  RegisterDriverRequest,
} from '@/types/auth';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  login: (payload: LoginRequest) => Promise<AuthUser>;
  registerDriver: (payload: RegisterDriverRequest) => Promise<MessageResponse>;
  logout: () => Promise<void>;
  refreshCurrentUser: () => Promise<AuthUser>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
  client?: ApiClient;
  storage?: TokenStorage;
}

export function AuthProvider({
  children,
  client = apiClient,
  storage = tokenStorage,
}: AuthProviderProps) {
  const authService = useMemo(
    () => (client === apiClient ? authApi : createAuthApi(client)),
    [client],
  );

  const [status, setStatus] = useState<AuthStatus>('hydrating');
  const [user, setUser] = useState<AuthUser | null>(null);
  const isMountedRef = useRef(true);
  const hydrationPromiseRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    client.setCallbacks({
      onSessionRefreshed: (session) => {
        if (!isMountedRef.current) return;
        if (session.user.role !== 'DRIVER') {
          void client.clearSession();
          setUser(null);
          setStatus('unauthenticated');
          return;
        }
        setUser(session.user);
        setStatus('authenticated');
      },
      onSessionExpired: () => {
        if (!isMountedRef.current) return;
        setUser(null);
        setStatus('unauthenticated');
      },
    });

    return () => {
      client.setCallbacks({});
    };
  }, [client]);

  useEffect(() => {
    if (!hydrationPromiseRef.current) {
      hydrationPromiseRef.current = (async () => {
        try {
          const stored = await storage.getTokens();
          if (!stored) {
            if (isMountedRef.current) {
              setUser(null);
              setStatus('unauthenticated');
            }
            return;
          }

          const currentUser = await authService.getMe();
          if (currentUser.role !== 'DRIVER') {
            await client.clearSession();
            if (isMountedRef.current) {
              setUser(null);
              setStatus('unauthenticated');
            }
            return;
          }

          if (isMountedRef.current) {
            setUser(currentUser);
            setStatus('authenticated');
          }
        } catch {
          await client.clearSession();
          if (isMountedRef.current) {
            setUser(null);
            setStatus('unauthenticated');
          }
        }
      })();
    }
  }, [authService, client, storage]);

  const login = useCallback(
    async (payload: LoginRequest): Promise<AuthUser> => {
      const session = await authService.login({
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
      });

      if (session.user.role !== 'DRIVER') {
        throw new ApiClientError({
          message: 'This application is restricted to driver accounts.',
          statusCode: 403,
          code: 'FORBIDDEN',
        });
      }

      await client.establishSession({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      });

      if (isMountedRef.current) {
        setUser(session.user);
        setStatus('authenticated');
      }

      return session.user;
    },
    [authService, client],
  );

  const registerDriver = useCallback(
    async (payload: RegisterDriverRequest): Promise<MessageResponse> => {
      return authService.registerDriver({
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        phone: payload.phone.trim(),
        password: payload.password,
      });
    },
    [authService],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authService.logout();
    } catch {
      // Always clear local credentials even if network logout fails or token already expired.
    } finally {
      await client.clearSession();
      if (isMountedRef.current) {
        setUser(null);
        setStatus('unauthenticated');
      }
    }
  }, [authService, client]);

  const refreshCurrentUser = useCallback(async (): Promise<AuthUser> => {
    const currentUser = await authService.getMe();
    if (currentUser.role !== 'DRIVER') {
      await client.clearSession();
      if (isMountedRef.current) {
        setUser(null);
        setStatus('unauthenticated');
      }
      throw new ApiClientError({
        message: 'This application is restricted to driver accounts.',
        statusCode: 403,
        code: 'FORBIDDEN',
      });
    }

    if (isMountedRef.current) {
      setUser(currentUser);
      setStatus('authenticated');
    }

    return currentUser;
  }, [authService, client]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      login,
      registerDriver,
      logout,
      refreshCurrentUser,
    }),
    [status, user, login, registerDriver, logout, refreshCurrentUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
