import axios from 'axios';
import type { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse } from '../types/api-response';
import type { AdminUser } from '../features/auth/types/auth.types';

declare module 'axios' {
  export interface AxiosRequestConfig {
    skipAuthRefresh?: boolean;
    authRefreshAttempted?: boolean;
  }

  export interface InternalAxiosRequestConfig {
    skipAuthRefresh?: boolean;
    authRefreshAttempted?: boolean;
  }
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  timeout: 15000,
});

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;
let onSessionExpired: () => void = () => {};

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function setSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler;
}

apiClient.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.set('Authorization', `Bearer ${accessToken}`);
  } else {
    config.headers.delete('Authorization');
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const config = error.config as InternalAxiosRequestConfig | undefined;
    const url = config?.url ?? '';
    const isWebAuthRequest =
      url.includes('/auth/web/login') ||
      url.includes('/auth/web/refresh') ||
      url.includes('/auth/web/logout');

    if (
      error.response?.status !== 401 ||
      !config ||
      config.skipAuthRefresh ||
      config.authRefreshAttempted ||
      isWebAuthRequest
    ) {
      return Promise.reject(error);
    }

    config.authRefreshAttempted = true;
    if (!refreshPromise) {
      refreshPromise = apiClient
        .post<ApiResponse<{ accessToken: string; user: AdminUser }>>(
          '/auth/web/refresh',
          {},
          { skipAuthRefresh: true },
        )
        .then((response) => {
          const token = response.data.data.accessToken;
          setAccessToken(token);
          return token;
        })
        .catch((refreshError: unknown) => {
          setAccessToken(null);
          onSessionExpired();
          throw refreshError;
        })
        .finally(() => {
          refreshPromise = null;
        });
    }

    try {
      await refreshPromise;
      return await apiClient.request(config);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);
