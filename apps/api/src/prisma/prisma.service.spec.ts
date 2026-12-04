
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  let service: PrismaService;

  beforeEach(() => {
    service = Object.create(PrismaService.prototype) as PrismaService;

    Object.assign(service, {
      $connect: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
      $disconnect: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
      logger: {
        log: jest.fn(),
      },
    });
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('calls $connect on onModuleInit', async () => {
    const connectSpy = jest.spyOn(service, '$connect');

    await service.onModuleInit();

    expect(connectSpy).toHaveBeenCalledTimes(1);
  });

  it('calls $disconnect on onModuleDestroy', async () => {
    const disconnectSpy = jest.spyOn(service, '$disconnect');

    await service.onModuleDestroy();

    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });
});
