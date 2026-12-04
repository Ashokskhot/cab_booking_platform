import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import { HealthController } from './health.controller';
import type { HealthService, HealthStatus } from './health.service';
import type { DatabaseHealth } from './health.service';

describe('HealthController', () => {
  let controller: HealthController;
  let mockHealthService: jest.Mocked<HealthService>;

  beforeEach(() => {
    mockHealthService = {
      check: jest.fn(),
      databaseCheck: jest.fn(),
    } as unknown as jest.Mocked<HealthService>;

    controller = new HealthController(mockHealthService);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns an ok health status', () => {
    const expected: HealthStatus = {
      status: 'ok',
      service: 'cab-booking-api',
      environment: 'test',
      version: '0.0.0',
      uptimeSeconds: 0,
      timestamp: '2026-01-01T00:00:00.000Z',
    };
    mockHealthService.check.mockReturnValue(expected);

    const result = controller.check();
    expect(result).toEqual(expected);
    expect(mockHealthService.check).toHaveBeenCalledTimes(1);
  });

  describe('databaseCheck', () => {
    it('returns ok when PostgreSQL, Prisma, and PostGIS are available', async () => {
      const expected: DatabaseHealth = {
        status: 'ok',
        postgresql: true,
        prisma: true,
        postgis: true,
        postgisVersion: '3.4.2',
      };
      mockHealthService.databaseCheck.mockResolvedValue(expected);

      const result = await controller.databaseCheck();
      expect(result).toEqual(expected);
      expect(mockHealthService.databaseCheck).toHaveBeenCalledTimes(1);
    });

    it('returns unhealthy when Prisma connection fails', async () => {
      const expected: DatabaseHealth = {
        status: 'unhealthy',
        postgresql: false,
        prisma: false,
        postgis: false,
        error: 'database_check_failed',
      };
      mockHealthService.databaseCheck.mockResolvedValue(expected);

      const result = await controller.databaseCheck();
      expect(result).toEqual(expected);
      expect(result.status).toBe('unhealthy');
      expect(result.error).toBe('database_check_failed');
    });

    it('returns healthy when PostGIS is not available', async () => {
      const expected: DatabaseHealth = {
        status: 'ok',
        postgresql: true,
        prisma: true,
        postgis: false,
      };
      mockHealthService.databaseCheck.mockResolvedValue(expected);

      const result = await controller.databaseCheck();
      expect(result.postgis).toBe(false);
      expect(result.status).toBe('ok');
    });
  });
});