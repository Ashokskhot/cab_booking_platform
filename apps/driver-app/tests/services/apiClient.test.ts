import {
  AxiosError,
  AxiosHeaders,
  CanceledError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

import { createApiClient, UPLOAD_TIMEOUT_MS } from '@/services/api/apiClient';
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

function makeAxiosResponse(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown,
): AxiosResponse {
  return {
    data,
    status,
    statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
    headers: new AxiosHeaders(),
    config,
  };
}

function makeAxiosHttpError(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown,
): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
    config,
    {},
    makeAxiosResponse(config, status, data),
  );
}

function createFileFormData(uri: string, mimeType = 'application/pdf'): FormData {
  const formData = new FormData();
  formData.append('documentType', 'IDENTITY_PROOF');
  const filePart = {
    uri,
    name: mimeType === 'application/pdf' ? 'doc.pdf' : 'doc.jpg',
    type: mimeType,
  };
  formData.append('file', filePart as unknown as Blob);
  // Mirror React Native's FormData (_parts & getParts) under Jest/Node 24.
  Object.defineProperty(formData, '_parts', {
    value: [
      ['documentType', 'IDENTITY_PROOF'],
      ['file', filePart],
    ],
    configurable: true,
  });
  Object.defineProperty(formData, 'getParts', {
    value: () => [
      {
        string: 'IDENTITY_PROOF',
        headers: { 'content-disposition': 'form-data; name="documentType"' },
        fieldName: 'documentType',
      },
      {
        ...filePart,
        headers: {
          'content-disposition': `form-data; name="file"; filename="${filePart.name}"`,
          'content-type': filePart.type,
        },
        fieldName: 'file',
      },
    ],
    configurable: true,
  });
  return formData;
}

function readFormDataEntriesCount(formData: FormData): number {
  const candidate = formData as unknown as {
    _parts?: unknown[];
    entries?: () => IterableIterator<unknown>;
  };
  if (Array.isArray(candidate._parts)) {
    return candidate._parts.length;
  }
  if (typeof candidate.entries === 'function') {
    return Array.from(candidate.entries()).length;
  }
  return 0;
}

describe('apiClient (Axios)', () => {
  it('handles JSON GET/POST, attaches Bearer token, unwraps envelope, and preserves case-insensitive custom Content-Type', async () => {
    const storage = createMemoryStorage({
      accessToken: 'acc-initial',
      refreshToken: 'ref-initial',
    });
    const capturedConfigs: InternalAxiosRequestConfig[] = [];
    const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>(
      async (config) => {
        capturedConfigs.push(config);
        return makeAxiosResponse(config, 200, {
          success: true,
          message: 'OK',
          data: { id: 'u1', role: 'DRIVER' },
          meta: null,
        });
      },
    );

    const client = createApiClient({
      adapter,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    const me = await client.request<{ id: string; role: string }>('/auth/me');
    expect(me).toEqual({ id: 'u1', role: 'DRIVER' });

    await client.request('/drivers/me/profile', {
      method: 'PATCH',
      body: { city: 'Pune' },
      headers: { 'content-type': 'application/merge-patch+json' },
    });

    expect(capturedConfigs[0]?.baseURL).toBe('http://10.162.118.228:3000/api/v1');
    expect(capturedConfigs[0]?.url).toBe('/auth/me');
    expect(capturedConfigs[0]?.method).toBe('get');
    expect(capturedConfigs[0]?.headers.get('Authorization')).toBe('Bearer acc-initial');

    expect(capturedConfigs[1]?.method).toBe('patch');
    expect(capturedConfigs[1]?.headers.get('Content-Type')).toBe(
      'application/merge-patch+json',
    );
    expect(capturedConfigs[1]?.data).toBe(JSON.stringify({ city: 'Pune' }));
  });

  it('handles 204 no-content and rejects unexpected non-JSON 200 string responses', async () => {
    const storage = createMemoryStorage({
      accessToken: 'acc-1',
      refreshToken: 'ref-1',
    });
    const adapter = jest
      .fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>()
      .mockImplementationOnce(async (config) => makeAxiosResponse(config, 204, ''))
      .mockImplementationOnce(async (config) =>
        makeAxiosResponse(config, 200, '<html>Unexpected Proxy Page</html>'),
      );

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const client = createApiClient({
        adapter,
        storage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      expect(await client.request('/noop', { method: 'DELETE' })).toBeUndefined();
      await expect(client.request('/auth/me')).rejects.toMatchObject({
        statusCode: 200,
        code: 'UNKNOWN_ERROR',
        message: 'Received an unexpected response from the server.',
      });
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('normalizes HTTP errors, network errors, timeouts, cancellations, config errors, and redacted dev diagnostics', async () => {
    const storage = createMemoryStorage({
      accessToken: 'secret-diagnostic-token',
      refreshToken: 'ref-1',
    });
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const missingBaseUrlClient = createApiClient({
        adapter: jest.fn(),
        storage,
        getBaseUrl: () => {
          throw new Error('EXPO_PUBLIC_API_URL missing');
        },
      });
      await expect(missingBaseUrlClient.request('/auth/me')).rejects.toMatchObject({
        code: 'CONFIG_ERROR',
        statusCode: 0,
      });

      const httpClient = createApiClient({
        adapter: jest
          .fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>()
          .mockImplementationOnce(async (config) => {
            throw makeAxiosHttpError(config, 400, {
              success: false,
              message: 'Validation failed',
              error: {
                code: 'VALIDATION_ERROR',
                details: { fields: ['email must be an email'] },
              },
              meta: null,
            });
          })
          .mockImplementationOnce(async (config) => {
            throw makeAxiosHttpError(config, 500, {
              success: false,
              message: 'Internal error',
              error: { code: 'INTERNAL_SERVER_ERROR', details: null },
              meta: null,
            });
          }),
        storage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      await expect(
        httpClient.request('/auth/login', {
          method: 'POST',
          body: { email: 'bad' },
          requiresAuth: false,
          skipRefresh: true,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        fieldErrors: ['email must be an email'],
      });

      await expect(httpClient.request('/drivers/me/profile')).rejects.toMatchObject({
        statusCode: 500,
        code: 'INTERNAL_SERVER_ERROR',
      });

      const networkClient = createApiClient({
        adapter: jest.fn(async (config) => {
          throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config, {});
        }),
        storage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      await expect(
        networkClient.request('/auth/me'),
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        statusCode: 0,
        message: 'Unable to reach the server. Please check your network connection.',
      });

      const timeoutClient = createApiClient({
        adapter: jest.fn(async (config) => {
          throw new AxiosError(
            'timeout of 15000ms exceeded',
            AxiosError.ETIMEDOUT,
            config,
            {},
          );
        }),
        storage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      await expect(timeoutClient.request('/auth/me')).rejects.toMatchObject({
        code: 'TIMEOUT_ERROR',
        statusCode: 0,
      });

      const controller = new AbortController();
      const cancelClient = createApiClient({
        adapter: jest.fn(async (config) => {
          controller.abort();
          throw new CanceledError('canceled', config);
        }),
        storage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      await expect(
        cancelClient.request('/auth/me', { signal: controller.signal }),
      ).rejects.toMatchObject({
        code: 'REQUEST_ABORTED',
        statusCode: 0,
      });

      const runtimeError = new Error('Serialization failure with Bearer secret-diagnostic-token');
      const runtimeClient = createApiClient({
        adapter: jest.fn(async () => {
          throw runtimeError;
        }),
        storage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      await expect(runtimeClient.request('/auth/me')).rejects.toMatchObject({
        code: 'REQUEST_ERROR',
        statusCode: 0,
        cause: runtimeError,
      });

      const loggedText = warnSpy.mock.calls.flat().join(' ');
      expect(loggedText).not.toContain('secret-diagnostic-token');
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe('Token refresh & session safety (Axios)', () => {
  it('handles single 401 refresh, concurrent 401 single-flight refresh, and updates SecureStore', async () => {
    const storage = createMemoryStorage({
      accessToken: 'expired-access',
      refreshToken: 'old-refresh',
    });
    const onSessionRefreshed = jest.fn();

    let refreshCallCount = 0;
    const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>(
      async (config) => {
        if (config.url === '/auth/refresh') {
          refreshCallCount += 1;
          await new Promise((resolve) => setTimeout(resolve, 20));
          return makeAxiosResponse(config, 201, {
            success: true,
            message: 'OK',
            data: {
              accessToken: 'rotated-access',
              refreshToken: 'rotated-refresh',
              expiresIn: 900,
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

        if (config.headers.get('Authorization') === 'Bearer expired-access') {
          throw makeAxiosHttpError(config, 401, {
            success: false,
            message: 'Unauthorized',
            error: { code: 'UNAUTHORIZED', details: null },
            meta: null,
          });
        }

        return makeAxiosResponse(config, 200, {
          success: true,
          message: 'OK',
          data: { path: config.url },
          meta: null,
        });
      },
    );

    const client = createApiClient({
      adapter,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });
    client.setCallbacks({ onSessionRefreshed });

    const [res1, res2] = await Promise.all([
      client.request<{ path: string }>('/drivers/me/profile'),
      client.request<{ path: string }>('/auth/me'),
    ]);

    expect(refreshCallCount).toBe(1);
    expect(res1.path).toBe('/drivers/me/profile');
    expect(res2.path).toBe('/auth/me');
    expect(await storage.getTokens()).toEqual({
      accessToken: 'rotated-access',
      refreshToken: 'rotated-refresh',
    });
    expect(onSessionRefreshed).toHaveBeenCalledTimes(1);
  });

  it('clears session on failed refresh, enforces retry-once, isolates login/register/logout, and preserves sessionEpoch', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      // 1. Failed refresh clears storage and triggers onSessionExpired.
      const failingStorage = createMemoryStorage({
        accessToken: 'expired-acc',
        refreshToken: 'revoked-ref',
      });
      const onSessionExpired = jest.fn();
      let refreshAttempts = 0;

      const failAdapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>(
        async (config) => {
          if (config.url === '/auth/refresh') {
            refreshAttempts += 1;
          }
          throw makeAxiosHttpError(config, 401, {
            success: false,
            message: 'Unauthorized',
            error: { code: 'UNAUTHORIZED', details: null },
            meta: null,
          });
        },
      );

      const failClient = createApiClient({
        adapter: failAdapter,
        storage: failingStorage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });
      failClient.setCallbacks({ onSessionExpired });

      await expect(failClient.request('/auth/me')).rejects.toBeInstanceOf(
        ApiClientError,
      );
      expect(refreshAttempts).toBe(1);
      expect(failAdapter).toHaveBeenCalledTimes(2);
      expect(failingStorage.clearTokens).toHaveBeenCalledTimes(1);
      expect(onSessionExpired).toHaveBeenCalledTimes(1);

      // 2. Skip refresh on login/register/logout and never loop after one retry.
      const urls: string[] = [];
      const loopAdapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>(
        async (config) => {
          urls.push(config.url ?? '');
          if (config.url === '/auth/refresh') {
            return makeAxiosResponse(config, 201, {
              success: true,
              message: 'OK',
              data: {
                accessToken: 'acc-2',
                refreshToken: 'ref-2',
                expiresIn: 900,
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
          throw makeAxiosHttpError(config, 401, {
            success: false,
            message: 'Unauthorized',
            error: { code: 'UNAUTHORIZED', details: null },
            meta: null,
          });
        },
      );

      const isolatedClient = createApiClient({
        adapter: loopAdapter,
        storage: createMemoryStorage({ accessToken: 'a', refreshToken: 'r' }),
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      await expect(
        isolatedClient.request('/auth/login', {
          method: 'POST',
          body: { email: 'a@b.com', password: 'bad' },
          requiresAuth: false,
          skipRefresh: true,
        }),
      ).rejects.toBeInstanceOf(ApiClientError);

      await expect(
        isolatedClient.request('/auth/register/driver', {
          method: 'POST',
          body: { name: 'A', email: 'a@b.com', password: 'pw', phone: '9999' },
          requiresAuth: false,
          skipRefresh: true,
        }),
      ).rejects.toBeInstanceOf(ApiClientError);

      await expect(
        isolatedClient.request('/auth/logout', {
          method: 'POST',
          requiresAuth: true,
          skipRefresh: true,
        }),
      ).rejects.toBeInstanceOf(ApiClientError);

      expect(urls.filter((u) => u === '/auth/refresh')).toHaveLength(0);

      await expect(isolatedClient.request('/auth/me')).rejects.toBeInstanceOf(
        ApiClientError,
      );
      expect(urls.filter((u) => u === '/auth/refresh')).toHaveLength(1);

      // 3. Session epoch protection: older 401 must not clear a newly logged-in session.
      const epochStorage = createMemoryStorage({
        accessToken: 'old-access',
        refreshToken: 'old-refresh',
      });
      const epochExpiredSpy = jest.fn();
      let oldConfig!: InternalAxiosRequestConfig;
      let rejectOldRequest!: (reason: unknown) => void;
      const epochRejectClient = createApiClient({
        adapter: jest.fn((config) => {
          oldConfig = config;
          return new Promise<AxiosResponse>((_resolve, reject) => {
            rejectOldRequest = reject;
          });
        }),
        storage: epochStorage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });
      epochRejectClient.setCallbacks({ onSessionExpired: epochExpiredSpy });

      const pendingOld = epochRejectClient.request('/auth/me');
      await Promise.resolve();
      await Promise.resolve();

      await epochRejectClient.establishSession({
        accessToken: 'new-login-access',
        refreshToken: 'new-login-refresh',
      });

      rejectOldRequest(
        makeAxiosHttpError(oldConfig, 401, {
          success: false,
          message: 'Unauthorized',
          error: { code: 'UNAUTHORIZED', details: null },
          meta: null,
        }),
      );

      await expect(pendingOld).rejects.toMatchObject({ statusCode: 401 });
      expect(epochExpiredSpy).not.toHaveBeenCalled();
      expect(await epochStorage.getTokens()).toEqual({
        accessToken: 'new-login-access',
        refreshToken: 'new-login-refresh',
      });
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe('Multipart uploads & binary downloads (Axios)', () => {
  it('sends file:// and content:// FormData with null Content-Type (native boundary), auth header, 60s timeout, and progress', async () => {
    const storage = createMemoryStorage({
      accessToken: 'acc-upload',
      refreshToken: 'ref-upload',
    });
    const captured: InternalAxiosRequestConfig[] = [];

    const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>(
      async (config) => {
        captured.push(config);
        config.onUploadProgress?.({
          loaded: 512,
          total: 1024,
          progress: 0.5,
          bytes: 512,
          lengthComputable: true,
        });
        return makeAxiosResponse(config, 201, {
          success: true,
          message: 'Uploaded',
          data: { id: `doc-${captured.length}` },
          meta: null,
        });
      },
    );

    const client = createApiClient({
      adapter,
      storage,
      getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
    });

    const progressEvents: number[] = [];
    const fileForm = createFileFormData('file:///cache/id.pdf');
    const res1 = await client.request<{ id: string }>('/drivers/me/documents', {
      method: 'POST',
      body: fileForm,
      headers: {
        'Content-Type': 'application/json',
        'content-type': 'multipart/form-data',
      },
      timeoutMs: UPLOAD_TIMEOUT_MS,
      onUploadProgress: (ev) => progressEvents.push(ev.loaded),
    });

    const contentForm = createFileFormData(
      'content://media/external/images/media/42',
      'image/jpeg',
    );
    const res2 = await client.request<{ id: string }>(
      '/drivers/me/vehicle/documents',
      {
        method: 'POST',
        body: contentForm,
        timeoutMs: UPLOAD_TIMEOUT_MS,
      },
    );

    expect(res1).toEqual({ id: 'doc-1' });
    expect(res2).toEqual({ id: 'doc-2' });
    expect(progressEvents).toEqual([512]);
    expect(captured[0]?.data).toBe(fileForm);
    expect(captured[1]?.data).toBe(contentForm);
    expect(captured[0]?.timeout).toBe(60_000);
    expect(captured[0]?.headers.get('Authorization')).toBe('Bearer acc-upload');
    expect(captured[0]?.headers.get('Content-Type')).toBeNull();
    expect(captured[0]?.headers.toJSON()['Content-Type']).toBeUndefined();
    expect(captured[1]?.headers.get('Content-Type')).toBeNull();
  });

  it('normalizes multipart 400/409/413 errors, timeout, cancellation, and FormData reuse on concurrent 401 refresh', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const storage = createMemoryStorage({
        accessToken: 'expired-access',
        refreshToken: 'old-refresh',
      });
      const sharedFormData = createFileFormData(
        'content://media/rc.jpg',
        'image/jpeg',
      );
      let refreshCount = 0;

      const refreshAdapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>(
        async (config) => {
          if (config.url === '/auth/refresh') {
            refreshCount += 1;
            await new Promise((resolve) => setTimeout(resolve, 15));
            return makeAxiosResponse(config, 201, {
              success: true,
              message: 'OK',
              data: {
                accessToken: 'rotated-access',
                refreshToken: 'rotated-refresh',
                expiresIn: 900,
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

          if (config.headers.get('Authorization') === 'Bearer expired-access') {
            throw makeAxiosHttpError(config, 401, {
              success: false,
              message: 'Unauthorized',
              error: { code: 'UNAUTHORIZED', details: null },
              meta: null,
            });
          }

          if (config.url === '/drivers/me/vehicle/documents') {
            expect(config.data).toBe(sharedFormData);
            expect(readFormDataEntriesCount(config.data as FormData)).toBe(2);
            return makeAxiosResponse(config, 201, {
              success: true,
              message: 'Uploaded',
              data: { id: 'doc-uploaded' },
              meta: null,
            });
          }

          return makeAxiosResponse(config, 200, {
            success: true,
            message: 'OK',
            data: { onboardingStatus: 'PENDING_SUBMISSION' },
            meta: null,
          });
        },
      );

      const client = createApiClient({
        adapter: refreshAdapter,
        storage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      const [uploadRes, onboardingRes] = await Promise.all([
        client.request<{ id: string }>('/drivers/me/vehicle/documents', {
          method: 'POST',
          body: sharedFormData,
          timeoutMs: UPLOAD_TIMEOUT_MS,
        }),
        client.request<{ onboardingStatus: string }>('/drivers/me/onboarding'),
      ]);

      expect(refreshCount).toBe(1);
      expect(uploadRes).toEqual({ id: 'doc-uploaded' });
      expect(onboardingRes).toEqual({ onboardingStatus: 'PENDING_SUBMISSION' });

      // Multipart 400 / 409 / 413 / timeout / cancel.
      const errorAdapter = jest
        .fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>()
        .mockImplementationOnce(async (config) => {
          throw makeAxiosHttpError(config, 400, {
            success: false,
            message: 'Invalid expiry',
            error: { code: 'BAD_REQUEST', details: { fields: ['Expiry required'] } },
            meta: null,
          });
        })
        .mockImplementationOnce(async (config) => {
          throw makeAxiosHttpError(config, 409, {
            success: false,
            message: 'Locked while under review',
            error: { code: 'CONFLICT', details: null },
            meta: null,
          });
        })
        .mockImplementationOnce(async (config) => {
          throw makeAxiosHttpError(config, 413, '');
        })
        .mockImplementationOnce(async (config) => {
          throw new AxiosError(
            'timeout of 60000ms exceeded',
            AxiosError.ETIMEDOUT,
            config,
            {},
          );
        })
        .mockImplementationOnce(async (config) => {
          throw new CanceledError('canceled', config);
        });

      const errClient = createApiClient({
        adapter: errorAdapter,
        storage: createMemoryStorage({ accessToken: 'a', refreshToken: 'r' }),
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      await expect(
        errClient.request('/drivers/me/documents', {
          method: 'POST',
          body: sharedFormData,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'BAD_REQUEST',
        fieldErrors: ['Expiry required'],
      });

      await expect(
        errClient.request('/drivers/me/documents', {
          method: 'POST',
          body: sharedFormData,
        }),
      ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

      await expect(
        errClient.request('/drivers/me/documents', {
          method: 'POST',
          body: sharedFormData,
        }),
      ).rejects.toMatchObject({ statusCode: 413, code: 'PAYLOAD_TOO_LARGE' });

      await expect(
        errClient.request('/drivers/me/documents', {
          method: 'POST',
          body: sharedFormData,
          timeoutMs: UPLOAD_TIMEOUT_MS,
        }),
      ).rejects.toMatchObject({ statusCode: 0, code: 'TIMEOUT_ERROR' });

      const cancelController = new AbortController();
      cancelController.abort();
      await expect(
        errClient.request('/drivers/me/documents', {
          method: 'POST',
          body: sharedFormData,
          signal: cancelController.signal,
        }),
      ).rejects.toMatchObject({ statusCode: 0, code: 'REQUEST_ABORTED' });
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('downloads binary Blob payloads cleanly and parses JSON or Blob-wrapped errors on failure', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const storage = createMemoryStorage({
        accessToken: 'acc-1',
        refreshToken: 'ref-1',
      });
      const expectedBlob = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
      const errorBlob = new Blob(
        [
          JSON.stringify({
            success: false,
            message: 'Compliance document not found',
            error: { code: 'NOT_FOUND', details: null },
            meta: null,
          }),
        ],
        { type: 'application/json' },
      );

      const adapter = jest
        .fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>()
        .mockImplementationOnce(async (config) => {
          expect(config.responseType).toBe('blob');
          expect(config.headers.get('Authorization')).toBe('Bearer acc-1');
          return makeAxiosResponse(config, 200, expectedBlob);
        })
        .mockImplementationOnce(async (config) => {
          throw makeAxiosHttpError(config, 404, errorBlob);
        })
        .mockImplementationOnce(async (config) => {
          throw makeAxiosHttpError(config, 403, {
            success: false,
            message: 'Forbidden',
            error: { code: 'FORBIDDEN', details: null },
            meta: null,
          });
        });

      const client = createApiClient({
        adapter,
        storage,
        getBaseUrl: () => 'http://10.162.118.228:3000/api/v1',
      });

      const downloaded = await client.request<Blob>(
        '/drivers/me/documents/doc-1/content',
        { responseType: 'blob' },
      );
      expect(downloaded).toBe(expectedBlob);

      await expect(
        client.request<Blob>('/drivers/me/documents/missing/content', {
          responseType: 'blob',
        }),
      ).rejects.toMatchObject({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Compliance document not found',
      });

      await expect(
        client.request<Blob>('/drivers/me/documents/forbidden/content', {
          responseType: 'blob',
        }),
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Forbidden',
      });
    } finally {
      warnSpy.mockRestore();
    }
  });
});
