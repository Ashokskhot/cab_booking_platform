import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Button, Text } from 'react-native';

import { AuthProvider, useAuth } from '@/features/auth/AuthContext';
import { createApiClient } from '@/services/api/apiClient';
import type { TokenStorage } from '@/services/auth/tokenStorage';
import type { AuthTokenPair } from '@/types/auth';

function createMemoryStorage(initial: AuthTokenPair | null = null): TokenStorage {
  let current = initial;
  return {
    saveTokens: jest.fn(async (tokens: AuthTokenPair) => {
      current = { ...tokens };
    }),
    getTokens: jest.fn(async () => (current ? { ...current } : null)),
    getAccessToken: jest.fn(async () => current?.accessToken ?? null),
    getRefreshToken: jest.fn(async () => current?.refreshToken ?? null),
    clearTokens: jest.fn(async () => {
      current = null;
    }),
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function Harness({
  onActionResult,
}: {
  onActionResult?: (value: unknown) => void;
}) {
  const { status, user, login, registerDriver, logout } = useAuth();

  return (
    <>
      <Text testID="auth-status">{status}</Text>
      <Text testID="auth-user">{user ? `${user.email}:${user.status}` : 'none'}</Text>
      <Button
        title="DoLogin"
        onPress={() => {
          void login({ email: 'driver@example.com', password: 'Password123!' })
            .then((u) => onActionResult?.(u))
            .catch((e: Error) => onActionResult?.(e.message));
        }}
      />
      <Button
        title="DoRegister"
        onPress={() => {
          void registerDriver({
            name: 'John Driver',
            email: 'driver@example.com',
            password: 'Password123!',
            phone: '9876543210',
          })
            .then((r) => onActionResult?.(r.message))
            .catch((e: Error) => onActionResult?.(e.message));
        }}
      />
      <Button
        title="DoLogout"
        onPress={() => {
          void logout().then(() => onActionResult?.('logged-out'));
        }}
      />
    </>
  );
}

describe('AuthContext', () => {
  it('hydrates to unauthenticated immediately when no credentials are stored', async () => {
    const storage = createMemoryStorage(null);
    const fetchMock = jest.fn();
    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    await render(
      <AuthProvider client={client} storage={storage}>
        <Harness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status').props.children).toBe('unauthenticated');
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('hydrates valid stored driver session including PENDING_VERIFICATION status', async () => {
    const storage = createMemoryStorage({
      accessToken: 'valid-acc',
      refreshToken: 'valid-ref',
    });
    const fetchMock = jest.fn(async () =>
      jsonResponse(200, {
        success: true,
        message: 'OK',
        data: {
          id: 'd1',
          email: 'driver@example.com',
          role: 'DRIVER',
          status: 'PENDING_VERIFICATION',
        },
        meta: null,
      }),
    );
    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    await render(
      <AuthProvider client={client} storage={storage}>
        <Harness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status').props.children).toBe('authenticated');
      expect(screen.getByTestId('auth-user').props.children).toBe(
        'driver@example.com:PENDING_VERIFICATION',
      );
    });
  });

  it('refreshes expired access token during startup hydration and rotates storage', async () => {
    const storage = createMemoryStorage({
      accessToken: 'expired-acc',
      refreshToken: 'valid-ref',
    });
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        return jsonResponse(201, {
          success: true,
          message: 'OK',
          data: {
            accessToken: 'fresh-acc',
            refreshToken: 'fresh-ref',
            expiresIn: '15m',
            user: {
              id: 'd1',
              email: 'driver@example.com',
              role: 'DRIVER',
              status: 'REJECTED',
            },
          },
          meta: null,
        });
      }

      const auth = (init?.headers as Record<string, string>)?.Authorization;
      if (auth === 'Bearer expired-acc') {
        return jsonResponse(401, {
          success: false,
          message: 'Unauthorized',
          error: { code: 'UNAUTHORIZED', details: null },
          meta: null,
        });
      }

      return jsonResponse(200, {
        success: true,
        message: 'OK',
        data: {
          id: 'd1',
          email: 'driver@example.com',
          role: 'DRIVER',
          status: 'REJECTED',
        },
        meta: null,
      });
    });

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    await render(
      <AuthProvider client={client} storage={storage}>
        <Harness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status').props.children).toBe('authenticated');
      expect(screen.getByTestId('auth-user').props.children).toBe(
        'driver@example.com:REJECTED',
      );
    });

    expect(await storage.getTokens()).toEqual({
      accessToken: 'fresh-acc',
      refreshToken: 'fresh-ref',
    });
  });

  it('clears credentials when refresh fails or user is non-DRIVER', async () => {
    const storage = createMemoryStorage({
      accessToken: 'company-acc',
      refreshToken: 'company-ref',
    });
    const fetchMock = jest.fn(async () =>
      jsonResponse(200, {
        success: true,
        message: 'OK',
        data: {
          id: 'c1',
          email: 'company@example.com',
          role: 'TRAVEL_COMPANY',
          status: 'ACTIVE',
        },
        meta: null,
      }),
    );

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    await render(
      <AuthProvider client={client} storage={storage}>
        <Harness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status').props.children).toBe('unauthenticated');
    });
    expect(storage.clearTokens).toHaveBeenCalled();

    // Also verify invalid refresh token during hydration clears credentials.
    const badStorage = createMemoryStorage({
      accessToken: 'expired-acc',
      refreshToken: 'invalid-ref',
    });
    const badFetch = jest.fn(async () =>
      jsonResponse(401, {
        success: false,
        message: 'Invalid refresh token',
        error: { code: 'UNAUTHORIZED', details: null },
        meta: null,
      }),
    );
    const badClient = createApiClient({
      fetchImpl: badFetch as unknown as typeof fetch,
      storage: badStorage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    await render(
      <AuthProvider client={badClient} storage={badStorage}>
        <Harness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status').props.children).toBe('unauthenticated');
    });
    expect(badStorage.clearTokens).toHaveBeenCalled();
  });

  it('supports driver login, non-DRIVER login rejection, registration, and logout', async () => {
    const storage = createMemoryStorage(null);
    let loginRole: 'DRIVER' | 'SUPER_ADMIN' = 'SUPER_ADMIN';

    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/auth/register/driver')) {
        return jsonResponse(201, {
          success: true,
          message: 'Operation completed successfully',
          data: { message: 'Registration successful. Driver verification pending.' },
          meta: null,
        });
      }

      if (url.endsWith('/auth/login')) {
        return jsonResponse(201, {
          success: true,
          message: 'Operation completed successfully',
          data: {
            accessToken: 'acc-1',
            refreshToken: 'ref-1',
            expiresIn: '15m',
            user: {
              id: 'u1',
              email: 'driver@example.com',
              role: loginRole,
              status: 'ACTIVE',
            },
          },
          meta: null,
        });
      }

      return jsonResponse(201, {
        success: true,
        message: 'Operation completed successfully',
        data: { message: 'Logged out successfully' },
        meta: null,
      });
    });

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    const actionResults: unknown[] = [];
    await render(
      <AuthProvider client={client} storage={storage}>
        <Harness onActionResult={(v) => actionResults.push(v)} />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-status').props.children).toBe('unauthenticated');
    });

    // Registration does not authenticate automatically.
    await fireEvent.press(screen.getByText('DoRegister'));
    await waitFor(() => {
      expect(actionResults).toContain(
        'Registration successful. Driver verification pending.',
      );
    });
    expect(screen.getByTestId('auth-status').props.children).toBe('unauthenticated');

    // Non-DRIVER login must be rejected.
    await fireEvent.press(screen.getByText('DoLogin'));
    await waitFor(() => {
      expect(actionResults).toContain(
        'This application is restricted to driver accounts.',
      );
    });
    expect(screen.getByTestId('auth-status').props.children).toBe('unauthenticated');

    // Valid DRIVER login succeeds and persists tokens.
    loginRole = 'DRIVER';
    await fireEvent.press(screen.getByText('DoLogin'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-status').props.children).toBe('authenticated');
    });
    expect(await storage.getTokens()).toEqual({
      accessToken: 'acc-1',
      refreshToken: 'ref-1',
    });

    // Logout clears tokens and transitions to unauthenticated.
    await fireEvent.press(screen.getByText('DoLogout'));
    await waitFor(() => {
      expect(screen.getByTestId('auth-status').props.children).toBe('unauthenticated');
    });
    expect(await storage.getTokens()).toBeNull();
  });
});
