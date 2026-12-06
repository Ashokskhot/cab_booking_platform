import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware.js';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { SwaggerModuleRoot } from './common/swagger/swagger.module.js';
import helmet from 'helmet';
import configuration from './config/configuration.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  // --- Global ValidationPipe ---
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // --- Global Response Interceptor ---
  app.useGlobalInterceptors(new ResponseInterceptor());

  // --- Global Exception Filter ---
  app.useGlobalFilters(new AllExceptionsFilter());

  // --- Helmet security headers ---
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: false,
    crossOriginOpenerPolicy: false,
    crossOriginEmbedderPolicy: false,
  }));

  // --- Request ID / Correlation ID middleware ---
  app.use(RequestIdMiddleware);


  // --- Global prefix ---
  const config = configuration();
  const apiPrefix = config.apiPrefix ?? 'api/v1';
  app.setGlobalPrefix(apiPrefix);
  const configService = app.get(ConfigService);
  const corsEnabled = configService.get<boolean>('corsEnabled') ?? true;
  const corsOrigins = configService.get<string[]>('corsOrigins') ?? [];
  app.enableCors({
    origin: corsEnabled ? corsOrigins : false,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
    ],
    maxAge: 600,
  });

  // --- Swagger / OpenAPI ---
  const isSwaggerEnabled = process.env.SWAGGER_ENABLED === 'true' || 
    (process.env.SWAGGER_ENABLED !== 'false' && process.env.NODE_ENV !== 'production');
  SwaggerModuleRoot.configure(app, isSwaggerEnabled);

  const port = config.port ?? 3000;

  await app.listen(port);
  console.log(`🚀 API listening on http://localhost:${port}/${apiPrefix}`);
}

void bootstrap();
