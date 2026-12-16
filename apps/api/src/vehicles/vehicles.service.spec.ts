import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { VehicleService } from './vehicle.service.js';
import type { CreateVehicleDto } from './dto/create-vehicle.dto.js';

describe('VehicleService', () => {
  const asyncMock = () => jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const tx = {
    $queryRaw: asyncMock(),
    driverProfile: { findUnique: asyncMock() },
    vehicle: {
      findFirst: asyncMock(),
      create: asyncMock(),
      update: asyncMock(),
    },
  };
  const prisma = {
    driverProfile: { findUnique: asyncMock() },
    vehicle: {
      findFirst: asyncMock(),
      findMany: asyncMock(),
      update: asyncMock(),
    },
    $transaction: asyncMock(),
  };
  let service: VehicleService;

  const dto: CreateVehicleDto = {
    registrationNumber: ' ab12 cd34 ',
    vehicleType: 'SEDAN',
    manufacturer: ' Toyota ',
    model: ' Camry ',
    manufacturingYear: 2022,
    seatingCapacity: 4,
    fuelType: 'PETROL',
    color: ' White ',
  };

  beforeEach(() => {
    jest.resetAllMocks();
    tx.$queryRaw.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(async (operation: unknown) => {
      if (typeof operation === 'function') return operation(tx);
      throw new Error('Unsupported transaction');
    });
    service = new VehicleService(prisma as unknown as PrismaService);
  });

  it('registers a normalized current vehicle', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_SUBMISSION',
    });
    tx.vehicle.findFirst.mockResolvedValue(null);
    tx.vehicle.create.mockResolvedValue({
      id: 'vehicle-1',
      registrationNumber: 'AB12 CD34',
      vehicleType: 'SEDAN',
      manufacturer: 'Toyota',
      model: 'Camry',
      manufacturingYear: 2022,
      seatingCapacity: 4,
      fuelType: 'PETROL',
      color: 'White',
      status: 'CURRENT',
      verificationStatus: 'PENDING',
      verifiedAt: null,
      replacesVehicleId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      documents: [],
    });

    const result = await service.register('user-1', dto);

    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.vehicle.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          driverProfileId: 'driver-1',
          registrationNumber: 'AB12 CD34',
          manufacturer: 'Toyota',
          model: 'Camry',
          status: 'CURRENT',
          verificationStatus: 'PENDING',
        }),
      }),
    );
    expect(result.status).toBe('CURRENT');
  });

  it('prevents registering a second active vehicle', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_SUBMISSION',
    });
    tx.vehicle.findFirst.mockResolvedValue({ id: 'vehicle-1' });
    await expect(service.register('user-1', dto)).rejects.toThrow(ConflictException);
  });

  it('returns missing profile as NotFoundException', async () => {
    tx.driverProfile.findUnique.mockResolvedValue(null);
    await expect(service.register('user-1', dto)).rejects.toThrow(NotFoundException);
  });

  it('updates a current vehicle and resets verification', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'REJECTED',
    });
    tx.vehicle.findFirst.mockResolvedValue({ id: 'vehicle-1' });
    tx.vehicle.update.mockResolvedValue({
      id: 'vehicle-1',
      registrationNumber: 'NEW-123',
      vehicleType: 'SUV',
      manufacturer: 'Toyota',
      model: 'Fortuner',
      manufacturingYear: 2024,
      seatingCapacity: 7,
      fuelType: 'DIESEL',
      color: 'Black',
      status: 'CURRENT',
      verificationStatus: 'PENDING',
      verifiedAt: null,
      replacesVehicleId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      documents: [],
    });

    await service.updateCurrent('user-1', {
      registrationNumber: ' new-123 ',
      vehicleType: 'SUV',
      seatingCapacity: 7,
      color: ' Black ',
    });

    expect(tx.vehicle.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          registrationNumber: 'NEW-123',
          vehicleType: 'SUV',
          seatingCapacity: 7,
          color: 'Black',
          verificationStatus: 'PENDING',
          verifiedAt: null,
          verifiedByUserId: null,
          rejectionReason: null,
        }),
      }),
    );
  });

  it('blocks vehicle registration, update, and replacement when onboarding is PENDING_REVIEW', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_REVIEW',
    });

    await expect(service.register('user-1', dto)).rejects.toThrow(ConflictException);
    await expect(service.updateCurrent('user-1', { color: 'Blue' })).rejects.toThrow(
      ConflictException,
    );
    await expect(
      service.replace('user-1', { ...dto, registrationNumber: 'NEW-999' }),
    ).rejects.toThrow(ConflictException);

    expect(tx.vehicle.create).not.toHaveBeenCalled();
    expect(tx.vehicle.update).not.toHaveBeenCalled();
  });

  it('rejects replacement with no current vehicle', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'APPROVED',
    });
    tx.vehicle.findFirst.mockResolvedValue(null);
    await expect(service.replace('user-1', dto)).rejects.toThrow(NotFoundException);
  });

  it('rejects replacement with the same registration number', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'APPROVED',
    });
    tx.vehicle.findFirst.mockResolvedValue({
      id: 'vehicle-1',
      registrationNumber: 'AB12 CD34',
    });
    await expect(service.replace('user-1', dto)).rejects.toThrow(BadRequestException);
  });

  it('preserves replacement history by replacing the old status and linking successor', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'APPROVED',
    });
    tx.vehicle.findFirst.mockResolvedValue({
      id: 'vehicle-1',
      registrationNumber: 'OLD-123',
    });
    tx.vehicle.update.mockResolvedValue({});
    tx.vehicle.create.mockResolvedValue({
      id: 'vehicle-2',
      registrationNumber: 'NEW-123',
      vehicleType: 'SEDAN',
      manufacturer: 'Toyota',
      model: 'Camry',
      manufacturingYear: 2022,
      seatingCapacity: 4,
      fuelType: 'PETROL',
      color: 'White',
      status: 'CURRENT',
      verificationStatus: 'PENDING',
      verifiedAt: null,
      replacesVehicleId: 'vehicle-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      documents: [],
    });

    await service.replace('user-1', {
      ...dto,
      registrationNumber: 'new-123',
    });

    expect(tx.vehicle.update).toHaveBeenCalledWith({
      where: { id: 'vehicle-1' },
      data: { status: 'REPLACED' },
    });
    expect(tx.vehicle.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          replacesVehicleId: 'vehicle-1',
          registrationNumber: 'NEW-123',
        }),
      }),
    );
  });

  it('returns replacement history for owner only', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({ id: 'driver-1' });
    prisma.vehicle.findMany.mockResolvedValue([]);
    await expect(service.getHistory('user-1')).resolves.toEqual([]);
    expect(prisma.vehicle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { driverProfileId: 'driver-1', status: { not: 'CURRENT' } },
      }),
    );
  });

  it('maps a duplicate registration database constraint to ConflictException', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_SUBMISSION',
    });
    tx.vehicle.findFirst.mockResolvedValue(null);
    tx.vehicle.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: '7',
        meta: {},
      }),
    );

    await expect(service.register('user-1', dto)).rejects.toThrow(
      ConflictException,
    );
  });
});
