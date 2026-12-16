import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateVehicleDto } from './dto/create-vehicle.dto.js';
import type { UpdateVehicleDto } from './dto/update-vehicle.dto.js';

const VEHICLE_SELECT = {
  id: true,
  registrationNumber: true,
  vehicleType: true,
  manufacturer: true,
  model: true,
  manufacturingYear: true,
  seatingCapacity: true,
  fuelType: true,
  color: true,
  status: true,
  verificationStatus: true,
  verifiedAt: true,
  rejectionReason: true,
  replacesVehicleId: true,
  createdAt: true,
  updatedAt: true,
  reviewHistory: {
    select: {
      decision: true,
      reason: true,
      reviewedAt: true,
    },
    orderBy: { reviewedAt: 'desc' as const },
  },
  documents: {
    where: { status: { not: 'REPLACED' as const } },
    select: {
      id: true,
      documentType: true,
      status: true,
      mimeType: true,
      sizeBytes: true,
      expiresAt: true,
      submittedAt: true,
      reviewedAt: true,
      rejectionReason: true,
    },
    orderBy: { submittedAt: 'desc' as const },
  },
} satisfies Prisma.VehicleSelect;

@Injectable()
export class VehicleService {
  constructor(private readonly prisma: PrismaService) {}

  async register(userId: string, dto: CreateVehicleDto) {
    try {
      const vehicle = await this.prisma.$transaction(async (tx) => {
        const driverProfileId = await this.lockMutableDriver(tx, userId);
        const current = await tx.vehicle.findFirst({
          where: { driverProfileId, status: 'CURRENT' },
          select: { id: true },
        });

        if (current) {
          throw new ConflictException(
            'A current vehicle is already registered; use vehicle replacement',
          );
        }

        return tx.vehicle.create({
          data: this.vehicleData(dto, driverProfileId),
          select: VEHICLE_SELECT,
        });
      });

      return this.vehicleView(vehicle);
    } catch (error) {
      this.throwForUniqueConstraint(error);
    }
  }

  async getCurrent(userId: string) {
    const driverProfileId = await this.driverProfileId(userId);
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { driverProfileId, status: 'CURRENT' },
      select: VEHICLE_SELECT,
    });

    if (!vehicle) {
      throw new NotFoundException('Current vehicle not found');
    }

    return this.vehicleView(vehicle);
  }

  async getHistory(userId: string) {
    const driverProfileId = await this.driverProfileId(userId);
    const vehicles = await this.prisma.vehicle.findMany({
      where: { driverProfileId, status: { not: 'CURRENT' } },
      select: VEHICLE_SELECT,
      orderBy: { createdAt: 'desc' },
    });

    return vehicles.map((vehicle) => this.vehicleView(vehicle));
  }

  async updateCurrent(userId: string, dto: UpdateVehicleDto) {
    try {
      const vehicle = await this.prisma.$transaction(async (tx) => {
        const driverProfileId = await this.lockMutableDriver(tx, userId);
        const current = await tx.vehicle.findFirst({
          where: { driverProfileId, status: 'CURRENT' },
          select: { id: true },
        });

        if (!current) {
          throw new NotFoundException('Current vehicle not found');
        }

        return tx.vehicle.update({
          where: { id: current.id },
          data: {
            ...this.updateData(dto),
            verificationStatus: 'PENDING',
            verifiedAt: null,
            verifiedByUserId: null,
            rejectionReason: null,
          },
          select: VEHICLE_SELECT,
        });
      });

      return this.vehicleView(vehicle);
    } catch (error) {
      this.throwForUniqueConstraint(error);
    }
  }

  async replace(userId: string, dto: CreateVehicleDto) {
    try {
      const vehicle = await this.prisma.$transaction(async (tx) => {
        const driverProfileId = await this.lockMutableDriver(tx, userId);
        const current = await tx.vehicle.findFirst({
          where: { driverProfileId, status: 'CURRENT' },
          select: { id: true, registrationNumber: true },
        });

        if (!current) {
          throw new NotFoundException('A current vehicle must exist to replace it');
        }

        const normalizedRegistration = dto.registrationNumber.trim().toUpperCase();
        if (normalizedRegistration === current.registrationNumber) {
          throw new BadRequestException(
            'Replacement vehicle must have a different registration number',
          );
        }

        await tx.vehicle.update({
          where: { id: current.id },
          data: { status: 'REPLACED' },
        });

        return tx.vehicle.create({
          data: {
            ...this.vehicleData(dto, driverProfileId),
            replacesVehicleId: current.id,
          },
          select: VEHICLE_SELECT,
        });
      });

      return this.vehicleView(vehicle);
    } catch (error) {
      this.throwForUniqueConstraint(error);
    }
  }

  private async driverProfileId(userId: string): Promise<string> {
    const profile = await this.prisma.driverProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    return profile.id;
  }

  private async lockMutableDriver(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<string> {
    await tx.$queryRaw`
      SELECT "id" FROM "driver_profiles"
      WHERE "user_id" = ${userId}::uuid
      FOR UPDATE
    `;

    const profile = await tx.driverProfile.findUnique({
      where: { userId },
      select: { id: true, onboardingStatus: true },
    });

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    if (profile.onboardingStatus === 'PENDING_REVIEW') {
      throw new ConflictException(
        'Submitted onboarding information cannot be modified while under review',
      );
    }

    return profile.id;
  }

  private vehicleData(dto: CreateVehicleDto, driverProfileId: string) {
    return {
      driverProfileId,
      registrationNumber: dto.registrationNumber.trim().toUpperCase(),
      vehicleType: dto.vehicleType,
      manufacturer: dto.manufacturer.trim(),
      model: dto.model.trim(),
      manufacturingYear: dto.manufacturingYear,
      seatingCapacity: dto.seatingCapacity,
      fuelType: dto.fuelType,
      color: dto.color.trim(),
      status: 'CURRENT' as const,
      verificationStatus: 'PENDING' as const,
    };
  }

  private updateData(dto: UpdateVehicleDto): Prisma.VehicleUncheckedUpdateInput {
    return {
      ...(dto.registrationNumber !== undefined && {
        registrationNumber: dto.registrationNumber.trim().toUpperCase(),
      }),
      ...(dto.vehicleType !== undefined && { vehicleType: dto.vehicleType }),
      ...(dto.manufacturer !== undefined && { manufacturer: dto.manufacturer.trim() }),
      ...(dto.model !== undefined && { model: dto.model.trim() }),
      ...(dto.manufacturingYear !== undefined && {
        manufacturingYear: dto.manufacturingYear,
      }),
      ...(dto.seatingCapacity !== undefined && { seatingCapacity: dto.seatingCapacity }),
      ...(dto.fuelType !== undefined && { fuelType: dto.fuelType }),
      ...(dto.color !== undefined && { color: dto.color.trim() }),
    };
  }

  private vehicleView(vehicle: Prisma.VehicleGetPayload<{ select: typeof VEHICLE_SELECT }>) {
    const now = new Date();
    return {
      ...vehicle,
      documents: vehicle.documents.map((document) => ({
        ...document,
        status:
          document.status === 'APPROVED' &&
          document.expiresAt !== null &&
          document.expiresAt <= now
            ? 'EXPIRED'
            : document.status,
      })),
    };
  }

  private throwForUniqueConstraint(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('Vehicle registration number is already in use');
    }

    throw error;
  }
}
