export interface ApiPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiMeta {
  pagination?: ApiPaginationMeta;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  meta: ApiMeta | null;
}

export interface ApiErrorDetails {
  fields?: string[];
  [key: string]: unknown;
}

export interface ApiErrorPayload {
  code: string;
  details: ApiErrorDetails | null;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  error: ApiErrorPayload;
  meta: null;
}

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'PAYLOAD_TOO_LARGE'
  | 'INTERNAL_SERVER_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT_ERROR'
  | 'REQUEST_ERROR'
  | 'REQUEST_ABORTED'
  | 'CONFIG_ERROR'
  | 'UNKNOWN_ERROR';

export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly fieldErrors: string[];
  readonly cause?: unknown;

  constructor(options: {
    message: string;
    statusCode: number;
    code: string;
    fieldErrors?: string[];
    cause?: unknown;
  }) {
    super(options.message);
    this.name = 'ApiClientError';
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.fieldErrors = options.fieldErrors ?? [];
    if (options.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}
