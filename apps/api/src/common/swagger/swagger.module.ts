// import { ConfigModule, Interceptor } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

/**
 * Swagger document configuration.
 *
 * - Title: Cab Booking API
 * - Description: API documentation for the Cab Booking Platform
 * - Version: 1.0
 * - URL: /api/docs
 * - Bearer auth support (scheme: bearer)
 * - Tags for endpoint organization
 * - Standard success/error response schemas
 *
 * Swagger is enabled by default (development) and can be disabled
 * via SWAGGER_ENABLED=false in production.
 */
export class SwaggerModuleRoot {
  static configure(app: INestApplication, isDev: boolean = true): void {
    const config = new DocumentBuilder()
      .setTitle('Cab Booking API')
      .setDescription('API documentation for the Cab Booking Platform')
      .setVersion('1.0')
      .addTag('Health')
      .addTag('Auth')
      .addTag('Users')
      .addTag('Drivers')
      .addTag('Vehicles')
      .addTag('Bookings')
      .addTag('Dispatch')
      .addTag('Tracking')
      .addTag('Notifications')
      .addTag('Payments')
      .addTag('Swagger')
      .addBearerAuth({
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      })
      .build();

    const document = SwaggerModule.createDocument(app, config);

    // Only mount Swagger in development or when explicitly enabled.
    if (isDev) {
      SwaggerModule.setup('api/docs', app, document, {
        swaggerOptions: {
          persistAuthorization: true,
          docExpansion: 'list',
          tagsSorter: 'alpha',
          operationsSorter: 'alpha',
        },
      });
    }
  }
}