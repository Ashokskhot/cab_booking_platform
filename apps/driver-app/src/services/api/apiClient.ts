import { getApiBaseUrl } from '@/config/env';
import { tokenStorage, type TokenStorage } from '@/services/auth/tokenStorage';
import {
  ApiClientError,
  type ApiErrorResponse,
  type ApiSuccessResponse,
} from '@/types/api';
import type { AuthSessionResponse, AuthTokenPair } from '@/types/auth';

const DEFAULT_TIMEOUT_MS = 15_000;

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  requiresAuth?: boolean;
  skipRefresh?: boolean;
  timeoutMs?: number;
}

export interface ApiClientCallbacks {
  onSessionRefreshed?: (session: AuthSessionResponse) => void;
  onSessionExpired?: () => void;
}

export interface ApiClientDeps {
  fetchImpl?: typeof fetch;
  storage?: TokenStorage;
  getBaseUrl?: () => string;
  defaultTimeoutMs?: number;
}

function normalizePath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

function isErrorEnvelope(value: unknown): value is ApiErrorResponse {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return obj.success === false && typeof obj.message === 'string';
}

function isSuccessEnvelope<T>(value: unknown): value is ApiSuccessResponse<T> {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return obj.success === true && 'data' in obj;
}

function normalizeHttpError(statusCode: number, payload: unknown): ApiClientError {
  if (isErrorEnvelope(payload)) {
    const fieldErrors = Array.isArray(payload.error?.details?.fields)
      ? payload.error.details.fields.filter(
          (item): item is string => typeof item === 'string',
        )
      : [];

    return new ApiClientError({
      message: payload.message,
      statusCode,
      code: payload.error?.code ?? 'HTTP_ERROR',
      fieldErrors,
    });
  }

  return new ApiClientError({
    message:
      statusCode === 401
        ? 'Your session is invalid or expired.'
        : 'Request failed. Please try again.',
    statusCode,
    code: statusCode === 401 ? 'UNAUTHORIZED' : 'HTTP_ERROR',
  });
}

export function createApiClient(deps: ApiClientDeps = {}) {
  const fetchFn = deps.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const storage = deps.storage ?? tokenStorage;
  const resolveBaseUrl = deps.getBaseUrl ?? (() => getApiBaseUrl());
  const defaultTimeoutMs = deps.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS;

  let callbacks: ApiClientCallbacks = {};
  let sessionEpoch = 0;
  let inFlightRefresh: Promise<string | null> | null = null;

  function setCallbacks(nextCallbacks: ApiClientCallbacks): void {
    callbacks = nextCallbacks;
  }

  function advanceEpoch(): number {
    sessionEpoch += 1;
    inFlightRefresh = null;
    return sessionEpoch;
  }

  async function establishSession(tokens: AuthTokenPair): Promise<void> {
    advanceEpoch();
    await storage.saveTokens(tokens);
  }

  async function clearSession(): Promise<void> {
    advanceEpoch();
    await storage.clearTokens();
  }

  async function executeFetch<T>(
    path: string,
    options: ApiRequestOptions,
    accessTokenOverride?: string,
  ): Promise<T> {
    let baseUrl: string;
    try {
      baseUrl = resolveBaseUrl();
    } catch (error) {
      throw new ApiClientError({
        message:
          error instanceof Error
            ? error.message
            : 'API base URL is not configured.',
        statusCode: 0,
        code: 'CONFIG_ERROR',
      });
    }

    const requiresAuth = options.requiresAuth ?? true;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers,
    };

    if (options.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    if (requiresAuth) {
      const token = accessTokenOverride ?? (await storage.getAccessToken());
      if (!token) {
        throw new ApiClientError({
          message: 'Authentication is required.',
          statusCode: 401,
          code: 'UNAUTHORIZED',
        });
      }
      headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${normalizePath(path)}`, {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new ApiClientError({
          message: 'Request timed out. Please check your connection and try again.',
          statusCode: 0,
          code: 'TIMEOUT_ERROR',
        });
      }

      throw new ApiClientError({
        message: 'Unable to reach the server. Please check your network connection.',
        statusCode: 0,
        code: 'NETWORK_ERROR',
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const rawText = await response.text();
    let parsed: unknown = null;
    if (rawText.trim().length > 0) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new ApiClientError({
          message: 'Received an unexpected response from the server.',
          statusCode: response.status,
          code: 'UNKNOWN_ERROR',
        });
      }
    }

    if (!response.ok) {
      throw normalizeHttpError(response.status, parsed);
    }

    if (isSuccessEnvelope<T>(parsed)) {
      return parsed.data;
    }

    return parsed as T;
  }

  async function refreshAccessTokenSingleFlight(
    requestEpoch: number,
  ): Promise<string | null> {
    if (requestEpoch !== sessionEpoch) {
      return null;
    }

    if (inFlightRefresh) {
      return inFlightRefresh;
    }

    const activePromise = (async (): Promise<string | null> => {
      try {
        const storedTokens = await storage.getTokens();
        if (!storedTokens?.refreshToken) {
          if (requestEpoch === sessionEpoch) {
            await storage.clearTokens();
            callbacks.onSessionExpired?.();
          }
          return null;
        }

        const refreshed = await executeFetch<AuthSessionResponse>('/auth/refresh', {
          method: 'POST',
          body: { refreshToken: storedTokens.refreshToken },
          requiresAuth: false,
          skipRefresh: true,
        });

        // Do not overwrite credentials if login/logout happened while refresh was in flight.
        if (requestEpoch !== sessionEpoch) {
          return null;
        }

        await storage.saveTokens({
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken,
        });
        callbacks.onSessionRefreshed?.(refreshed);
        return refreshed.accessToken;
      } catch {
        if (requestEpoch === sessionEpoch) {
          await storage.clearTokens();
          callbacks.onSessionExpired?.();
        }
        return null;
      }
    })();

    inFlightRefresh = activePromise;
    return activePromise.finally(() => {
      if (inFlightRefresh === activePromise) {
        inFlightRefresh = null;
      }
    });
  }

  async function request<T>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    const requiresAuth = options.requiresAuth ?? true;
    const shouldRefresh = requiresAuth && !options.skipRefresh;
    const requestEpoch = sessionEpoch;

    try {
      return await executeFetch<T>(path, options);
    } catch (error) {
      if (
        !(error instanceof ApiClientError) ||
        error.statusCode !== 401 ||
        !shouldRefresh ||
        requestEpoch !== sessionEpoch
      ) {
        throw error;
      }

      const freshAccessToken = await refreshAccessTokenSingleFlight(requestEpoch);
      if (!freshAccessToken || requestEpoch !== sessionEpoch) {
        throw error;
      }

      // Retry exactly once with the rotated access token and refresh disabled.
      return executeFetch<T>(
        path,
        {
          ...options,
          skipRefresh: true,
        },
        freshAccessToken,
      );
    }
  }

  return {
    request,
    refreshSession: () => refreshAccessTokenSingleFlight(sessionEpoch),
    establishSession,
    clearSession,
    setCallbacks,
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

export const apiClient = createApiClient();
