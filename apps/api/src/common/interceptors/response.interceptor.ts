import {
  Injectable,
} from '@nestjs/common';
import type { ExecutionContext, CallHandler } from '@nestjs/common';
import type { Observable } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import type { Response, Request } from 'express';
import type { ApiResponse } from '../types/api-response.types.js';

/**
 * Wraps successful JSON responses in the standard API envelope.
 *
 *   { success: true, message, data, meta }
 *
 * Preserves HTTP status codes. Does not wrap 204 No Content, file
 * downloads, or streams. Controllers should return business data,
 * not ApiResponse objects. The interceptor adds the envelope.
 */
@Injectable()
export class ResponseInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<unknown>> {
    const ctx = context.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const defaultMessage = request.method === 'GET' ? 'Records fetched successfully' : 'Operation completed successfully';

    return next.handle().pipe(
      map((data) => {
        const statusCode = response.statusCode;

        // Do not wrap terminal/non-JSON responses.
        if (statusCode === 204 || data === null) {
          return data;
        }

        // Check if data is already an ApiResponse envelope (double-wrap prevention)
        const isAlreadyEnveloped =
          data &&
          typeof data === 'object' &&
          'success' in data &&
          'message' in data &&
          'data' in data &&
          'meta' in data;

        if (isAlreadyEnveloped) {
          // Controller already returned an envelope; pass through unchanged.
          return data;
        }

        return {
          success: true,
          message: defaultMessage,
          data: data as unknown,
          meta: null,
        } as ApiResponse<unknown>;
      }),
      catchError((error) => {
        // Pass through error status codes without wrapping
        return throwError(() => error);
      }),
    );
  }
}
