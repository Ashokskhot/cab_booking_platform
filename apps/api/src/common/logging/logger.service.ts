
import type { LoggerService } from '@nestjs/common';
import { Injectable, Scope } from '@nestjs/common';
import pino from 'pino';
import type { Logger as PinoLogger } from 'pino';

export type AppLogLevel =
  | 'fatal'
  | 'error'
  | 'warn'
  | 'info'
  | 'debug'
  | 'trace'
  | 'silent';

const SENSITIVE_FIELDS = [
  'password',
  'token',
  'access_token',
  'refresh_token',
  'jwt',
  'authorization',
  'api_key',
  'apikey',
  'secret',
  'connection_string',
  'database_url',
  'datasource_url',
  'credential',
];

@Injectable({ scope: Scope.TRANSIENT })
export class AppLoggerService implements LoggerService {
  private readonly logger: PinoLogger;
  private readonly context?: string;

  constructor(context?: string) {
    this.context = context;

    const configuredLevel = process.env.LOG_LEVEL ?? 'info';

    const transport =
      process.env.NODE_ENV === 'development' &&
      process.env.LOG_PRETTY !== 'false'
        ? {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'SYS:standard',
              ignore: 'pid,hostname',
            },
          }
        : undefined;

    this.logger = pino({
      level: configuredLevel,
      base: {
        pid: process.pid,
        hostname: process.env.HOSTNAME ?? 'localhost',
        service: 'cab-booking-api',
      },
      timestamp: pino.stdTimeFunctions.isoTime,
      redact: {
        paths: SENSITIVE_FIELDS.flatMap((field) => [
          field,
          `*.${field}`,
          `*.*.${field}`,
        ]),
        censor: '[REDACTED]',
      },
      ...(transport ? { transport } : {}),
    });
  }

  log(message: string, context?: string): void {
    this.logger.info(this.addContext(message, context));
  }

  error(message: string, trace?: string, context?: string): void {
    this.logger.error(
      {
        ...this.addContext(message, context),
        ...(trace ? { trace } : {}),
      },
    );
  }

  warn(message: string, context?: string): void {
    this.logger.warn(this.addContext(message, context));
  }

  debug(message: string, context?: string): void {
    this.logger.debug(this.addContext(message, context));
  }

  verbose(message: string, context?: string): void {
    this.logger.trace(this.addContext(message, context));
  }

  private addContext(
    message: string,
    context?: string,
  ): Record<string, unknown> {
    return {
      ...(this.context ? { context: this.context } : {}),
      ...(context ? { context } : {}),
      message,
    };
  }
}
