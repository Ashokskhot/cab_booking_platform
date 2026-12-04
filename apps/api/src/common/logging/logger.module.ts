import type { DynamicModule} from '@nestjs/common';
import { Module } from '@nestjs/common';
import { AppLoggerService } from './logger.service.js';

/**
 * Provides the structured AppLoggerService to the application.
 *
 * Register LoggerModule in AppModule to make AppLoggerService available
 * globally. Individual services can inject AppLoggerService with a context
 * string (typically the class name) for structured log output.
 */
@Module({})
export class LoggerModule {
  /**
   * Registers the logger globally so any service can inject AppLoggerService.
   */
  static forRoot(): DynamicModule {
    return {
      module: LoggerModule,
      providers: [
        {
          provide: AppLoggerService,
          useFactory: () => new AppLoggerService(),
        },
      ],
      exports: [AppLoggerService],
      global: true,
    };
  }
}