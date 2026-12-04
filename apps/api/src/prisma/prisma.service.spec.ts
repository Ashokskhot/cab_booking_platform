import { jest } from '@jest/globals';
import { PrismaService } from './prisma.service';
import type { PrismaClient } from '../generated/prisma/client';
import { Logger } from '@nestjs/common';

describe('PrismaService', () => {
  let service: PrismaService;

  beforeEach(() => {
    const prismaClientMock: Pick<PrismaClient, '$connect' | '$disconnect'> = {
      $connect: jest.fn().mockResolvedValue(undefined),
      $disconnect: jest.fn().mockResolvedValue(undefined),
    };

    service = Object.create(PrismaService.prototype);
    // Initialize the logger (normally done in the constructor).
    (service as PrismaService & { logger: Logger }).logger = new Logger(
      PrismaService.name,
    );
    Object.assign(service, prismaClientMock);
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('calls $connect on onModuleInit', async () => {
    const connectSpy = jest.spyOn(service, '$connect');
    await service.onModuleInit();
    expect(connectSpy).toHaveBeenCalledTimes(1);
    connectSpy.mockRestore();
  });

  it('calls $disconnect on onModuleDestroy', async () => {
    const disconnectSpy = jest.spyOn(service, '$disconnect');
    await service.onModuleDestroy();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
    disconnectSpy.mockRestore();
  });
});