import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.validation';
import configuration from './config/configuration';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { LoggerModule } from './common/logging/logger.module';
import { SwaggerModuleRoot } from './common/swagger/swagger.module';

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
    LoggerModule.forRoot(),
    SwaggerModuleRoot,
  ],
})
export class AppModule {}
