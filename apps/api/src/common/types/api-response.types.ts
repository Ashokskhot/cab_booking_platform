/**
 * Standard API response envelope used across all JSON endpoints.
 *
 * Successful responses wrap data in this structure. Error responses use
 * ApiErrorResponse. Paginated responses include a `meta` object.
 */
export interface ApiResponse<T = unknown> {
  success: true;
  message: string;
  data: T;
  meta: ApiMeta | null;
}

/**
 * Pagination metadata included in list responses.
 */
export interface ApiPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Metadata attached to API responses.
 */
export interface ApiMeta {
  pagination?: ApiPaginationMeta;
}

/**
 * Standard error response envelope.
 */
export interface ApiErrorResponse {
  success: false;
  message: string;
  error: ApiErrorDetail;
  meta: null;
}

/**
 * Structured error detail returned to clients.
 */
export interface ApiErrorDetail {
  code: string;
  details: Record<string, unknown> | null;
}

/**
 * Options for building a success response.
 */
export interface ResponseBuilderOptions<T = unknown> {
  message: string;
  data: T;
  statusCode?: number;
  meta?: ApiMeta | null;
}

/**
 * Helper to build pagination metadata.
 */
export function buildPaginationMeta(
  page: number,
  limit: number,
  total: number,
): ApiPaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}