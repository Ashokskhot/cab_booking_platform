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
import { ProfileModule } from './profiles/profile.module.js';
import { VehicleModule } from './vehicles/vehicle.module.js';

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
    ProfileModule,
    VehicleModule,
    AdminModule,
    LoggerModule.forRoot(),
    SwaggerModuleRoot,
  ],
})
export class AppModule {}
