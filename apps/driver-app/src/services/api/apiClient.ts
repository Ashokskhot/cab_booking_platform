import {
  AxiosError,
  AxiosHeaders,
  create as createAxios,
  isAxiosError,
  isCancel,
  type AxiosAdapter,
  type AxiosProgressEvent,
  type InternalAxiosRequestConfig,
} from 'axios';

import { getApiBaseUrl } from '@/config/env';
import { tokenStorage, type TokenStorage } from '@/services/auth/tokenStorage';
import {
  ApiClientError,
  type ApiErrorResponse,
  type ApiSuccessResponse,
} from '@/types/api';
import type { AuthSessionResponse, AuthTokenPair } from '@/types/auth';

const DEFAULT_TIMEOUT_MS = 15_000;
export const UPLOAD_TIMEOUT_MS = 60_000;

export type ApiResponseType = 'json' | 'blob';

export interface UploadProgressInfo {
  loaded: number;
  total?: number;
  progress?: number;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  requiresAuth?: boolean;
  skipRefresh?: boolean;
  timeoutMs?: number;
  responseType?: ApiResponseType;
  signal?: AbortSignal;
  onUploadProgress?: (event: UploadProgressInfo) => void;
}

export interface ApiClientCallbacks {
  onSessionRefreshed?: (session: AuthSessionResponse) => void;
  onSessionExpired?: () => void;
}

export interface ApiClientDeps {
  adapter?: AxiosAdapter;
  storage?: TokenStorage;
  getBaseUrl?: () => string;
  defaultTimeoutMs?: number;
}

interface InternalRequestConfig extends InternalAxiosRequestConfig {
  _requiresAuth?: boolean;
  _skipRefresh?: boolean;
  _retried?: boolean;
  _requestEpoch?: number;
  _path?: string;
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

function isFormDataBody(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

function sanitizeDiagnosticMessage(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:token|access_token|refresh_token)=)[^&\s]+/gi, '$1[REDACTED]')
    .slice(0, 240);
}

function logDevDiagnostic(
  method: string,
  path: string,
  clientError: ApiClientError,
): void {
  if (typeof __DEV__ === 'undefined' || !__DEV__) {
    return;
  }
  const safePath = normalizePath(path).split('?', 1)[0] ?? '/';
  const underlying =
    clientError.cause instanceof Error
      ? clientError.cause.message
      : clientError.message;
  console.warn(
    `[apiClient] ${method.toUpperCase()} ${safePath} failed (${clientError.code}, status ${clientError.statusCode}): ${sanitizeDiagnosticMessage(underlying)}`,
  );
}

function readBlobText(blob: Blob): Promise<string | null> {
  const candidate = blob as unknown as { text?: () => Promise<string> };
  if (typeof candidate.text === 'function') {
    return candidate.text().catch(() => null);
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsText(blob);
    });
  }
  return Promise.resolve(null);
}

async function extractErrorPayload(data: unknown): Promise<unknown> {
  if (data == null) {
    return null;
  }
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    const text = await readBlobText(data);
    if (!text || text.trim().length === 0) {
      return null;
    }
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return null;
    }
  }
  if (typeof data === 'string') {
    if (data.trim().length === 0) {
      return null;
    }
    try {
      return JSON.parse(data) as unknown;
    } catch {
      return null;
    }
  }
  return data;
}

function normalizeHttpError(
  statusCode: number,
  payload: unknown,
  cause?: unknown,
): ApiClientError {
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
      cause,
    });
  }

  if (statusCode === 413) {
    return new ApiClientError({
      message: 'File exceeds the maximum allowed upload size.',
      statusCode,
      code: 'PAYLOAD_TOO_LARGE',
      cause,
    });
  }

  return new ApiClientError({
    message:
      statusCode === 401
        ? 'Your session is invalid or expired.'
        : 'Request failed. Please try again.',
    statusCode,
    code: statusCode === 401 ? 'UNAUTHORIZED' : 'HTTP_ERROR',
    cause,
  });
}

async function normalizeAxiosFailure(error: unknown): Promise<ApiClientError> {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (isCancel(error) || (error instanceof Error && error.name === 'AbortError')) {
    return new ApiClientError({
      message: 'Request was cancelled.',
      statusCode: 0,
      code: 'REQUEST_ABORTED',
      cause: error,
    });
  }

  if (isAxiosError(error)) {
    if (
      error.code === AxiosError.ETIMEDOUT ||
      (error.code === AxiosError.ECONNABORTED &&
        error.message.toLowerCase().includes('timeout'))
    ) {
      return new ApiClientError({
        message: 'Request timed out. Please check your connection and try again.',
        statusCode: 0,
        code: 'TIMEOUT_ERROR',
        cause: error,
      });
    }

    if (error.code === AxiosError.ECONNABORTED) {
      return new ApiClientError({
        message: 'Request was cancelled.',
        statusCode: 0,
        code: 'REQUEST_ABORTED',
        cause: error,
      });
    }

    if (error.response) {
      const payload = await extractErrorPayload(error.response.data);
      return normalizeHttpError(error.response.status, payload, error);
    }

    if (error.code === AxiosError.ERR_NETWORK || Boolean(error.request)) {
      return new ApiClientError({
        message: 'Unable to reach the server. Please check your network connection.',
        statusCode: 0,
        code: 'NETWORK_ERROR',
        cause: error,
      });
    }
  }

  if (error instanceof TypeError) {
    return new ApiClientError({
      message: 'Unable to reach the server. Please check your network connection.',
      statusCode: 0,
      code: 'NETWORK_ERROR',
      cause: error,
    });
  }

  return new ApiClientError({
    message:
      error instanceof Error && error.message.trim().length > 0
        ? error.message
        : 'Unable to prepare or send the request. Please try again.',
    statusCode: 0,
    code: 'REQUEST_ERROR',
    cause: error,
  });
}

export function createApiClient(deps: ApiClientDeps = {}) {
  const storage = deps.storage ?? tokenStorage;
  const resolveBaseUrl = deps.getBaseUrl ?? (() => getApiBaseUrl());
  const defaultTimeoutMs = deps.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS;

  const axiosInstance = createAxios({
    timeout: defaultTimeoutMs,
    adapter:
      deps.adapter ?? (typeof XMLHttpRequest !== 'undefined' ? 'xhr' : undefined),
    transitional: {
      clarifyTimeoutError: true,
    },
  });

  // Never force a global JSON Content-Type so FormData uploads can omit it cleanly.
  delete axiosInstance.defaults.headers.common['Content-Type'];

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

        const refreshed = await request<AuthSessionResponse>('/auth/refresh', {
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

  axiosInstance.interceptors.request.use(async (rawConfig) => {
    const config = rawConfig as InternalRequestConfig;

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
        cause: error,
      });
    }

    config.baseURL = baseUrl;

    const headers = AxiosHeaders.from(config.headers);
    if (!headers.hasAccept()) {
      headers.setAccept(config.responseType === 'blob' ? '*/*' : 'application/json');
    }

    if (isFormDataBody(config.data)) {
      // Null Content-Type tells Axios dispatchRequest not to default form-urlencoded and
      // omits the header from XMLHttpRequest so native OkHttp generates the boundary.
      headers.setContentType(null);
    } else if (config.data !== undefined && !headers.hasContentType()) {
      headers.setContentType('application/json');
    }

    if (!config._retried) {
      config._requestEpoch = sessionEpoch;
    }

    const requiresAuth = config._requiresAuth ?? true;
    if (requiresAuth && !config._retried) {
      const token = await storage.getAccessToken();
      if (!token) {
        throw new ApiClientError({
          message: 'Authentication is required.',
          statusCode: 401,
          code: 'UNAUTHORIZED',
        });
      }
      headers.setAuthorization(`Bearer ${token}`);
    }

    config.headers = headers;
    return config;
  });

  axiosInstance.interceptors.response.use(
    (response) => {
      if (response.status === 204) {
        return undefined;
      }

      if (response.config.responseType === 'blob') {
        return response.data;
      }

      if (
        typeof response.data === 'string' &&
        response.data.trim().length > 0
      ) {
        const unexpectedError = new ApiClientError({
          message: 'Received an unexpected response from the server.',
          statusCode: response.status,
          code: 'UNKNOWN_ERROR',
        });
        const config = response.config as InternalRequestConfig;
        logDevDiagnostic(
          config.method ?? 'GET',
          config._path ?? config.url ?? '/',
          unexpectedError,
        );
        throw unexpectedError;
      }

      if (isSuccessEnvelope(response.data)) {
        return response.data.data;
      }

      return response.data;
    },
    async (error: unknown) => {
      if (error instanceof ApiClientError) {
        throw error;
      }

      const config = isAxiosError(error)
        ? (error.config as InternalRequestConfig | undefined)
        : undefined;
      const statusCode = isAxiosError(error)
        ? error.response?.status
        : undefined;
      const requiresAuth = config?._requiresAuth ?? true;
      const shouldRefresh = requiresAuth && !config?._skipRefresh;
      const requestEpoch = config?._requestEpoch;

      if (
        statusCode === 401 &&
        config &&
        shouldRefresh &&
        !config._retried &&
        requestEpoch !== undefined &&
        requestEpoch === sessionEpoch
      ) {
        const freshAccessToken = await refreshAccessTokenSingleFlight(requestEpoch);
        if (freshAccessToken && requestEpoch === sessionEpoch) {
          const retryHeaders = AxiosHeaders.from(config.headers);
          retryHeaders.setAuthorization(`Bearer ${freshAccessToken}`);

          const retryConfig: InternalRequestConfig = {
            ...config,
            headers: retryHeaders,
            _retried: true,
            _skipRefresh: true,
            _requestEpoch: requestEpoch,
          };
          return axiosInstance.request(retryConfig);
        }
      }

      const clientError = await normalizeAxiosFailure(error);
      logDevDiagnostic(
        config?.method ?? 'REQUEST',
        config?._path ?? config?.url ?? '/',
        clientError,
      );
      throw clientError;
    },
  );

  function request<T>(
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<T> {
    const normalizedPath = normalizePath(path);
    const onUploadProgress = options.onUploadProgress;

    const config: InternalRequestConfig = {
      url: normalizedPath,
      method: options.method ?? 'GET',
      data: options.body,
      headers: AxiosHeaders.from(options.headers),
      timeout: options.timeoutMs ?? defaultTimeoutMs,
      responseType: options.responseType ?? 'json',
      signal: options.signal,
      _requiresAuth: options.requiresAuth ?? true,
      _skipRefresh: options.skipRefresh ?? false,
      _retried: false,
      _path: normalizedPath,
      ...(onUploadProgress
        ? {
            onUploadProgress: (event: AxiosProgressEvent) => {
              onUploadProgress({
                loaded: event.loaded,
                ...(event.total !== undefined ? { total: event.total } : {}),
                ...(event.progress !== undefined
                  ? { progress: event.progress }
                  : {}),
              });
            },
          }
        : {}),
    };

    return axiosInstance.request(config) as Promise<T>;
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
