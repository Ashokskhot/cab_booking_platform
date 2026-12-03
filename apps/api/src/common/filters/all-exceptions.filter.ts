
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface ValidationErrorResponse {
  message?: string | string[];
  error?: string;
  statusCode?: number;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message = 'Internal server error';
    let code = 'INTERNAL_SERVER_ERROR';
    let details: Record<string, unknown> | null = null;

    if (exception instanceof HttpException) {
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else {
        const body = exceptionResponse as ValidationErrorResponse;
        const messages = body.message;

        if (Array.isArray(messages)) {
          message = 'Validation failed';
          code = 'VALIDATION_ERROR';
          details = { fields: messages };
        } else if (typeof messages === 'string') {
          message = messages;
        } else {
          message = body.error ?? exception.message;
        }
      }

      if (status !== HttpStatus.BAD_REQUEST || code !== 'VALIDATION_ERROR') {
        code = this.getErrorCode(status);
      }
    }

    const requestContext = {
      requestId: response.getHeader('X-Request-ID'),
      correlationId: response.getHeader('X-Correlation-ID'),
    };

    const logMessage =
      `${request.method} ${request.originalUrl ?? request.url} -> ${status}`;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${logMessage} ${JSON.stringify(requestContext)}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(`${logMessage} ${JSON.stringify(requestContext)}`);
    }

    response.status(status).json({
      success: false,
      message,
      error: {
        code,
        details,
      },
      meta: null,
    });
  }

  private getErrorCode(status: number): string {
    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      default:
        return status >= HttpStatus.INTERNAL_SERVER_ERROR
          ? 'INTERNAL_SERVER_ERROR'
          : 'HTTP_ERROR';
    }
  }
}
