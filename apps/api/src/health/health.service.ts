import { Injectable, Logger } from '@nestjs/common';
// PrismaService must be imported as a value (not `import type`) because
// NestJS dependency injection resolves it at runtime via reflect-metadata.
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import { PrismaService } from '../prisma/prisma.service';

export interface HealthStatus {
  status: 'ok' | 'degraded' | 'unhealthy';
  service: string;
  environment: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
  database?: DatabaseHealth;
}

export interface DatabaseHealth {
  status: 'ok' | 'unhealthy';
  postgresql: boolean;
  prisma: boolean;
  postgis: boolean;
  postgisVersion?: string;
  error?: string;
}

/**
 * Health-check business logic. Kept out of the controller so the controller
 * only handles routing/HTTP concerns.
 */
@Injectable()
export class HealthService {
  private readonly startedAt = Date.now();
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  check(): HealthStatus {
    return {
      status: 'ok',
      service: 'cab-booking-api',
      environment: process.env.NODE_ENV ?? 'development',
      version: process.env.npm_package_version ?? '0.0.0',
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Checks database connectivity: PostgreSQL, Prisma Client, and PostGIS.
   * Never exposes passwords, connection strings, SQL errors, or stack traces.
   */
  async databaseCheck(): Promise<DatabaseHealth> {
    const health: DatabaseHealth = {
      status: 'ok',
      postgresql: false,
      prisma: false,
      postgis: false,
    };

    try {
      // Verify Prisma Client is initialized and can open a connection.
      await this.prisma.$connect();
      health.prisma = true;

      // Verify PostgreSQL connectivity.
      await this.prisma.$queryRawUnsafe('SELECT 1');
      health.postgresql = true;

      // Verify PostGIS availability.
      const postgisResult = await this.prisma.$queryRawUnsafe<
        Array<{ postgis_lib_version: string }>
      >(`SELECT postgis_lib_version() AS postgis_lib_version`);

      if (postgisResult?.[0]?.postgis_lib_version) {
        health.postgis = true;
        health.postgisVersion = postgisResult[0].postgis_lib_version;
      }

      health.status = 'ok';
    } catch {
      this.logger.error('Database health check failed', undefined);
      health.status = 'unhealthy';
      health.error = 'database_check_failed';
    }

    return health;
  }
}