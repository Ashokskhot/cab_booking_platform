import { AxiosError, AxiosHeaders } from 'axios';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiClient,
  setAccessToken,
  setSessionExpiredHandler,
} from '../src/lib/api-client';

function response(
  config: InternalAxiosRequestConfig,
  data: unknown,
  status = 200,
) {
  return {
    config,
    data,
    headers: new AxiosHeaders(),
    status,
    statusText: status === 201 ? 'Created' : 'OK',
  };
}

function unauthorized(config: InternalAxiosRequestConfig) {
  const result = response(
    config,
    { success: false, message: 'Unauthorized', data: null, meta: null },
    401,
  );
  return new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, {}, result);
}

describe('API client authentication', () => {
  let originalAdapter: AxiosAdapter | undefined;

  beforeEach(() => {
    originalAdapter = apiClient.defaults.adapter;
    setAccessToken(null);
    setSessionExpiredHandler(() => undefined);
  });

  afterEach(() => {
    if (originalAdapter) apiClient.defaults.adapter = originalAdapter;
  });

  it('attaches the in-memory token and shares one refresh across concurrent 401s', async () => {
    setAccessToken('expired-token');
    let protectedCalls = 0;
    let refreshCalls = 0;
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/web/refresh') {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return response(
          config,
          {
            success: true,
            data: { accessToken: 'fresh-token', expiresIn: '10m', user: null },
            message: 'ok',
            meta: null,
          },
          201,
        );
      }

      protectedCalls += 1;
      const authorization = config.headers.get('Authorization');
      if (authorization === 'Bearer expired-token') throw unauthorized(config);
      expect(authorization).toBe('Bearer fresh-token');
      return response(config, { success: true, data: 'ok', message: 'ok', meta: null });
    };

    const results = await Promise.all([
      apiClient.get('/private/one'),
      apiClient.get('/private/two'),
    ]);

    expect(results).toHaveLength(2);
    expect(refreshCalls).toBe(1);
    expect(protectedCalls).toBe(4);
  });

  it('clears the token and expires the session when refresh fails', async () => {
    const expired = vi.fn();
    setAccessToken('expired-token');
    setSessionExpiredHandler(expired);
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/web/refresh') {
        throw unauthorized(config);
      }
      if (config.url === '/public') {
        expect(config.headers.get('Authorization')).toBeUndefined();
        return response(config, {
          success: true,
          data: 'public',
          message: 'ok',
          meta: null,
        });
      }
      throw unauthorized(config);
    };

    await expect(apiClient.get('/private')).rejects.toBeDefined();
    expect(expired).toHaveBeenCalledOnce();
    await expect(apiClient.get('/public')).resolves.toBeDefined();
  });
});
