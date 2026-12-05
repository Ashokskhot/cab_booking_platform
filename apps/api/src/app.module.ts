import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.validation.js';
import configuration from './config/configuration.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { LoggerModule } from './common/logging/logger.module.js';
import { SwaggerModuleRoot } from './common/swagger/swagger.module.js';
import { AuthModule } from './auth/auth.module.js';
import { AdminModule } from './admin/admin.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
      load: [configuration],
    }),
    HealthModule,
    PrismaModule,
    AuthModule,
    AdminModule,
    LoggerModule.forRoot(),
    SwaggerModuleRoot,
  ],
})
export class AppModule {}
