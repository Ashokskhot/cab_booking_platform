import { createApiClient } from '@/services/api/apiClient';
import type { TokenStorage } from '@/services/auth/tokenStorage';
import { ApiClientError } from '@/types/api';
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

describe('apiClient', () => {
  it('unwraps backend success envelopes and attaches Bearer access tokens', async () => {
    const storage = createMemoryStorage({
      accessToken: 'acc-initial',
      refreshToken: 'ref-initial',
    });
    const fetchMock = jest.fn(async () =>
      jsonResponse(200, {
        success: true,
        message: 'Records fetched successfully',
        data: { id: 'u1', role: 'DRIVER' },
        meta: null,
      }),
    );

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    const result = await client.request<{ id: string; role: string }>('/auth/me');

    expect(result).toEqual({ id: 'u1', role: 'DRIVER' });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://10.162.118.228:3000/api/v1/auth/me',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer acc-initial',
        }),
      }),
    );
  });

  it('normalizes backend error envelopes including validation field errors', async () => {
    const fetchMock = jest.fn(async () =>
      jsonResponse(400, {
        success: false,
        message: 'Validation failed',
        error: {
          code: 'VALIDATION_ERROR',
          details: { fields: ['email must be an email'] },
        },
        meta: null,
      }),
    );

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage: createMemoryStorage(),
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    await expect(
      client.request('/auth/login', {
        method: 'POST',
        body: { email: 'bad', password: 'secret' },
        requiresAuth: false,
        skipRefresh: true,
      }),
    ).rejects.toMatchObject({
      name: 'ApiClientError',
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      fieldErrors: ['email must be an email'],
    });
  });

  it('normalizes network failures and request timeouts', async () => {
    const networkClient = createApiClient({
      fetchImpl: jest.fn(async () => {
        throw new TypeError('Network request failed');
      }) as unknown as typeof fetch,
      storage: createMemoryStorage(),
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    await expect(
      networkClient.request('/auth/login', {
        method: 'POST',
        requiresAuth: false,
      }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR', statusCode: 0 });

    const abortClient = createApiClient({
      fetchImpl: jest.fn((_url, init) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
        });
      }) as unknown as typeof fetch,
      storage: createMemoryStorage(),
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      defaultTimeoutMs: 15,
    });

    await expect(
      abortClient.request('/auth/login', {
        method: 'POST',
        requiresAuth: false,
      }),
    ).rejects.toMatchObject({ code: 'TIMEOUT_ERROR', statusCode: 0 });
  });

  it('shares a single refresh request across simultaneous 401 responses and updates both tokens', async () => {
    const storage = createMemoryStorage({
      accessToken: 'expired-access',
      refreshToken: 'old-refresh',
    });
    const onSessionRefreshed = jest.fn();

    let refreshCallCount = 0;
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) {
        refreshCallCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        return jsonResponse(201, {
          success: true,
          message: 'Operation completed successfully',
          data: {
            accessToken: 'rotated-access',
            refreshToken: 'rotated-refresh',
            expiresIn: '15m',
            user: {
              id: 'u1',
              email: 'driver@example.com',
              role: 'DRIVER',
              status: 'PENDING_VERIFICATION',
            },
          },
          meta: null,
        });
      }

      const authHeader = (init?.headers as Record<string, string>)?.Authorization;
      if (authHeader === 'Bearer expired-access') {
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
        data: { path: url },
        meta: null,
      });
    });

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });
    client.setCallbacks({ onSessionRefreshed });

    const [res1, res2] = await Promise.all([
      client.request<{ path: string }>('/drivers/me/profile'),
      client.request<{ path: string }>('/auth/me'),
    ]);

    expect(refreshCallCount).toBe(1);
    expect(res1.path).toContain('/drivers/me/profile');
    expect(res2.path).toContain('/auth/me');
    expect(await storage.getTokens()).toEqual({
      accessToken: 'rotated-access',
      refreshToken: 'rotated-refresh',
    });
    expect(onSessionRefreshed).toHaveBeenCalledTimes(1);
  });

  it('clears credentials on failed refresh without recursive retries or retry loops', async () => {
    const storage = createMemoryStorage({
      accessToken: 'expired-access',
      refreshToken: 'revoked-refresh',
    });
    const onSessionExpired = jest.fn();

    let refreshAttempts = 0;
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/auth/refresh')) {
        refreshAttempts += 1;
      }
      return jsonResponse(401, {
        success: false,
        message: 'Refresh token reuse detected. Please log in again.',
        error: { code: 'UNAUTHORIZED', details: null },
        meta: null,
      });
    });

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });
    client.setCallbacks({ onSessionExpired });

    await expect(client.request('/auth/me')).rejects.toBeInstanceOf(ApiClientError);

    expect(refreshAttempts).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(storage.clearTokens).toHaveBeenCalledTimes(1);
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('never refreshes on login, register, logout, or after a retry 401', async () => {
    const storage = createMemoryStorage({
      accessToken: 'acc-1',
      refreshToken: 'ref-1',
    });
    const urls: string[] = [];
    const fetchMock = jest.fn(async (url: string) => {
      urls.push(url);
      if (url.endsWith('/auth/refresh')) {
        return jsonResponse(201, {
          success: true,
          message: 'OK',
          data: {
            accessToken: 'acc-2',
            refreshToken: 'ref-2',
            expiresIn: '15m',
            user: {
              id: 'u1',
              email: 'd@e.com',
              role: 'DRIVER',
              status: 'ACTIVE',
            },
          },
          meta: null,
        });
      }
      return jsonResponse(401, {
        success: false,
        message: 'Unauthorized',
        error: { code: 'UNAUTHORIZED', details: null },
        meta: null,
      });
    });

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    await expect(
      client.request('/auth/login', {
        method: 'POST',
        body: { email: 'a@b.com', password: 'bad' },
        requiresAuth: false,
        skipRefresh: true,
      }),
    ).rejects.toBeInstanceOf(ApiClientError);

    await expect(
      client.request('/auth/register/driver', {
        method: 'POST',
        body: { name: 'A', email: 'a@b.com', password: 'password123', phone: '9999' },
        requiresAuth: false,
        skipRefresh: true,
      }),
    ).rejects.toBeInstanceOf(ApiClientError);

    await expect(
      client.request('/auth/logout', {
        method: 'POST',
        requiresAuth: true,
        skipRefresh: true,
      }),
    ).rejects.toBeInstanceOf(ApiClientError);

    expect(urls.filter((u) => u.endsWith('/auth/refresh'))).toHaveLength(0);

    // Even when /auth/refresh succeeds once, a second 401 on the retried request must not loop.
    await expect(client.request('/auth/me')).rejects.toBeInstanceOf(ApiClientError);
    expect(urls.filter((u) => u.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('prevents an older failed request from clearing a newly established session', async () => {
    const storage = createMemoryStorage({
      accessToken: 'old-access',
      refreshToken: 'old-refresh',
    });
    const onSessionExpired = jest.fn();

    let resolveOldRequest!: (value: Response) => void;
    const fetchMock = jest.fn(() => {
      return new Promise<Response>((resolve) => {
        resolveOldRequest = resolve;
      });
    });

    const client = createApiClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });
    client.setCallbacks({ onSessionExpired });

    const oldRequestPromise = client.request('/auth/me');
    await Promise.resolve();

    // Establish a fresh login session while the previous request is still in flight.
    await client.establishSession({
      accessToken: 'new-login-access',
      refreshToken: 'new-login-refresh',
    });

    resolveOldRequest(
      jsonResponse(401, {
        success: false,
        message: 'Unauthorized',
        error: { code: 'UNAUTHORIZED', details: null },
        meta: null,
      }),
    );

    await expect(oldRequestPromise).rejects.toBeInstanceOf(ApiClientError);
    expect(onSessionExpired).not.toHaveBeenCalled();
    expect(await storage.getTokens()).toEqual({
      accessToken: 'new-login-access',
      refreshToken: 'new-login-refresh',
    });
  });
});
