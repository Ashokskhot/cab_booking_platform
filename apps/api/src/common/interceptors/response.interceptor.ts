
import {
  Injectable,
  StreamableFile,
} from '@nestjs/common';
import type { ExecutionContext, CallHandler } from '@nestjs/common';
import type { Observable } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import type { Response, Request } from 'express';
import type {
  ApiResponse,
  ApiPaginationMeta,
} from '../types/api-response.types.js';

@Injectable()
export class ResponseInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<unknown>> {
    const ctx = context.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const defaultMessage =
      request.method === 'GET'
        ? 'Records fetched successfully'
        : 'Operation completed successfully';

    return next.handle().pipe(
      map((data) => {
        const statusCode = response.statusCode;

        if (
          statusCode === 204 ||
          data === null ||
          data instanceof StreamableFile
        ) {
          return data;
        }

        const isAlreadyEnveloped =
          data &&
          typeof data === 'object' &&
          'success' in data &&
          'message' in data &&
          'data' in data &&
          'meta' in data;

        if (isAlreadyEnveloped) {
          return data;
        }

        // Extract pagination metadata from paginated service results.
        const isPaginated =
          data &&
          typeof data === 'object' &&
          'items' in data &&
          'meta' in data &&
          this.isPaginationMeta(data.meta);

        if (isPaginated) {
          const { meta: pagination, ...responseData } = data;

          return {
            success: true,
            message: defaultMessage,
            data: responseData,
            meta: {
              pagination,
            },
          };
        }

        return {
          success: true,
          message: defaultMessage,
          data,
          meta: null,
        };
      }),
      catchError((error) => throwError(() => error)),
    );
  }

  private isPaginationMeta(
    value: unknown,
  ): value is ApiPaginationMeta {
    if (!value || typeof value !== 'object') {
      return false;
    }

    const meta = value as Record<string, unknown>;

    return (
      typeof meta.page === 'number' &&
      typeof meta.limit === 'number' &&
      typeof meta.total === 'number' &&
      typeof meta.totalPages === 'number'
    );
  }
}
