import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ComplianceService, MAX_DOCUMENT_SIZE_BYTES } from './compliance.service.js';
import type { DocumentStorage } from './document-storage.js';

describe('ComplianceService', () => {
  const asyncMock = () => jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const tx = {
    $queryRaw: asyncMock(),
    driverProfile: {
      findUnique: asyncMock(),
    },
    vehicle: {
      findFirst: asyncMock(),
    },
    complianceDocument: {
      findFirst: asyncMock(),
      updateMany: asyncMock(),
      create: asyncMock(),
    },
  };
  const prisma = {
    driverProfile: { findUnique: asyncMock() },
    vehicle: { findFirst: asyncMock() },
    complianceDocument: {
      findMany: asyncMock(),
      findFirst: asyncMock(),
      findUnique: asyncMock(),
    },
    $transaction: asyncMock(),
  };
  const storage: DocumentStorage = {
    save: jest.fn<(key: string, contents: Buffer) => Promise<void>>(),
    read: jest.fn<(key: string) => Promise<Buffer>>(),
    remove: jest.fn<(key: string) => Promise<void>>(),
  };
  let service: ComplianceService;

  beforeEach(() => {
    jest.resetAllMocks();
    storage.save.mockResolvedValue(undefined);
    storage.read.mockResolvedValue(Buffer.from('document'));
    storage.remove.mockResolvedValue(undefined);
    prisma.$transaction.mockImplementation(async (operation: unknown) => {
      if (typeof operation === 'function') return operation(tx);
      throw new Error('Unsupported transaction');
    });
    service = new ComplianceService(
      prisma as unknown as PrismaService,
      storage,
    );
  });

  it('uploads a valid PDF and persists metadata', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_SUBMISSION',
    });
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_SUBMISSION',
    });
    tx.complianceDocument.findFirst.mockResolvedValue(null);
    tx.complianceDocument.create.mockResolvedValue({
      id: 'document-1',
      driverProfileId: 'driver-1',
      vehicleId: null,
      documentType: 'IDENTITY_PROOF',
      status: 'PENDING',
      mimeType: 'application/pdf',
      sizeBytes: 12,
      expiresAt: null,
      submittedAt: new Date(),
      reviewedAt: null,
      rejectionReason: null,
      replacesDocumentId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.uploadDriverDocument(
      'user-1',
      { documentType: 'IDENTITY_PROOF' },
      { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
    );

    expect(storage.save).toHaveBeenCalledWith(expect.any(String), expect.any(Buffer));
    expect(tx.complianceDocument.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          driverProfileId: 'driver-1',
          vehicleId: null,
          documentType: 'IDENTITY_PROOF',
          status: 'PENDING',
          mimeType: 'application/pdf',
        }),
      }),
    );
    expect(result).not.toHaveProperty('storageKey');
  });

  it('rejects unsupported MIME types', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({ id: 'driver-1' });
    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF' },
        { buffer: Buffer.from('plain'), mimetype: 'text/plain', size: 5 },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects content that does not match the claimed MIME type', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({ id: 'driver-1' });
    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF' },
        { buffer: Buffer.from('not a pdf'), mimetype: 'application/pdf', size: 9 },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects files over 10 MiB', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({ id: 'driver-1' });
    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF' },
        {
          buffer: Buffer.alloc(MAX_DOCUMENT_SIZE_BYTES + 1),
          mimetype: 'application/pdf',
          size: MAX_DOCUMENT_SIZE_BYTES + 1,
        },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('requires expiry for expiry-bearing document types', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({ id: 'driver-1' });
    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'DRIVING_LICENCE' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects invalid expiry values', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({ id: 'driver-1' });
    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF', expiresAt: 'not-a-date' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('replaces previous document metadata and preserves its id', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'REJECTED',
    });
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'REJECTED',
    });
    tx.complianceDocument.findFirst.mockResolvedValue({ id: 'document-old' });
    tx.complianceDocument.updateMany.mockResolvedValue({ count: 1 });
    tx.complianceDocument.create.mockResolvedValue({
      id: 'document-new',
      driverProfileId: 'driver-1',
      vehicleId: null,
      documentType: 'IDENTITY_PROOF',
      status: 'PENDING',
      mimeType: 'application/pdf',
      sizeBytes: 12,
      expiresAt: null,
      submittedAt: new Date(),
      reviewedAt: null,
      rejectionReason: null,
      replacesDocumentId: 'document-old',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.uploadDriverDocument(
      'user-1',
      { documentType: 'IDENTITY_PROOF' },
      { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
    );

    expect(tx.complianceDocument.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'REPLACED' },
      }),
    );
    expect(tx.complianceDocument.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ replacesDocumentId: 'document-old' }),
      }),
    );
  });

  it('removes newly stored content when database persistence fails', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_SUBMISSION',
    });
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_SUBMISSION',
    });
    tx.complianceDocument.findFirst.mockResolvedValue(null);
    tx.complianceDocument.create.mockRejectedValue(new Error('database failure'));

    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow('database failure');
    expect(storage.remove).toHaveBeenCalledWith(expect.any(String));
  });

  it('blocks uploads immediately without saving bytes when already PENDING_REVIEW', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_REVIEW',
    });
    prisma.vehicle.findFirst.mockResolvedValue({
      id: 'vehicle-1',
      driverProfileId: 'driver-1',
      driver: { onboardingStatus: 'PENDING_REVIEW' },
    });

    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.uploadVehicleDocument(
        'user-1',
        { documentType: 'VEHICLE_REGISTRATION' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(ConflictException);

    expect(storage.save).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('cleans up stored bytes and keeps documents untouched if upload loses a race to PENDING_REVIEW', async () => {
    const storedFiles = new Map<string, Buffer>();
    storage.save.mockImplementation(async (key: string, contents: Buffer) => {
      storedFiles.set(key, Buffer.from(contents));
    });
    storage.remove.mockImplementation(async (key: string) => {
      storedFiles.delete(key);
    });

    prisma.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_SUBMISSION',
    });
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_REVIEW',
    });

    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(ConflictException);

    const saveOrder = storage.save.mock.invocationCallOrder[0];
    const txOrder = prisma.$transaction.mock.invocationCallOrder[0];
    expect(saveOrder).toBeLessThan(txOrder);
    expect(storedFiles.size).toBe(0);
    expect(tx.complianceDocument.create).not.toHaveBeenCalled();
  });

  it('cleans up stored bytes if vehicle ceases to be CURRENT before upload commits', async () => {
    prisma.vehicle.findFirst.mockResolvedValue({
      id: 'vehicle-1',
      driverProfileId: 'driver-1',
      driver: { onboardingStatus: 'APPROVED' },
    });
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'APPROVED',
    });
    tx.vehicle.findFirst.mockResolvedValue(null);

    await expect(
      service.uploadVehicleDocument(
        'user-1',
        { documentType: 'VEHICLE_REGISTRATION' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(NotFoundException);

    expect(storage.remove).toHaveBeenCalledWith(expect.any(String));
    expect(tx.complianceDocument.create).not.toHaveBeenCalled();
  });

  it('blocks retrieval of another users document', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({ id: 'driver-1' });
    prisma.complianceDocument.findFirst.mockResolvedValue(null);
    await expect(
      service.readDriverDocument('user-1', 'document-2'),
    ).rejects.toThrow(NotFoundException);
  });

  it('reads private document content only after ownership lookup', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({ id: 'driver-1' });
    prisma.complianceDocument.findFirst.mockResolvedValue({
      id: 'document-1',
      driverProfileId: 'driver-1',
      vehicleId: null,
      documentType: 'IDENTITY_PROOF',
      status: 'APPROVED',
      storageKey: '11111111-1111-4111-8111-111111111111',
      mimeType: 'application/pdf',
      sizeBytes: 8,
      expiresAt: null,
      submittedAt: new Date(),
      reviewedAt: new Date(),
      rejectionReason: null,
      replacesDocumentId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.readDriverDocument('user-1', 'document-1');
    expect(storage.read).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111111',
    );
    expect(result.contents).toEqual(Buffer.from('document'));
  });

  it('rejects vehicle document uploads for a driver without a current vehicle', async () => {
    prisma.vehicle.findFirst.mockResolvedValue(null);
    await expect(
      service.uploadVehicleDocument(
        'user-1',
        { documentType: 'VEHICLE_INSURANCE', expiresAt: '2028-12-31' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('allows replacing a REJECTED document during PENDING_REVIEW while blocking APPROVED and PENDING documents', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_REVIEW',
    });
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_REVIEW',
    });

    // 1. APPROVED document cannot be replaced during PENDING_REVIEW.
    prisma.complianceDocument.findFirst.mockResolvedValueOnce({ status: 'APPROVED' });
    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(ConflictException);
    expect(storage.save).not.toHaveBeenCalled();

    // 2. PENDING document cannot be replaced during PENDING_REVIEW.
    prisma.complianceDocument.findFirst.mockResolvedValueOnce({ status: 'PENDING' });
    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(ConflictException);
    expect(storage.save).not.toHaveBeenCalled();

    // 3. REJECTED driver document CAN be replaced during PENDING_REVIEW.
    prisma.complianceDocument.findFirst.mockResolvedValueOnce({ status: 'REJECTED' });
    tx.complianceDocument.findFirst.mockResolvedValueOnce({
      id: 'doc-rejected-1',
      status: 'REJECTED',
    });
    tx.complianceDocument.updateMany.mockResolvedValueOnce({ count: 1 });
    tx.complianceDocument.create.mockResolvedValueOnce({
      id: 'doc-replacement-1',
      driverProfileId: 'driver-1',
      vehicleId: null,
      documentType: 'IDENTITY_PROOF',
      status: 'PENDING',
      mimeType: 'application/pdf',
      sizeBytes: 12,
      expiresAt: null,
      submittedAt: new Date(),
      reviewedAt: null,
      rejectionReason: null,
      replacesDocumentId: 'doc-rejected-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const replaced = await service.uploadDriverDocument(
      'user-1',
      { documentType: 'IDENTITY_PROOF' },
      { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
    );

    expect(replaced).toMatchObject({
      id: 'doc-replacement-1',
      status: 'PENDING',
      replacesDocumentId: 'doc-rejected-1',
    });
    expect(tx.complianceDocument.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'REPLACED' } }),
    );
  });

  it('cleans up stored bytes if a concurrent PENDING_REVIEW replacement already replaced the rejected document', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_REVIEW',
    });
    prisma.complianceDocument.findFirst.mockResolvedValueOnce({ status: 'REJECTED' });
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_REVIEW',
    });
    tx.complianceDocument.findFirst.mockResolvedValueOnce({
      id: 'doc-already-pending',
      status: 'PENDING',
    });

    await expect(
      service.uploadDriverDocument(
        'user-1',
        { documentType: 'IDENTITY_PROOF' },
        { buffer: Buffer.from('%PDF-1.7test'), mimetype: 'application/pdf', size: 12 },
      ),
    ).rejects.toThrow(ConflictException);

    expect(storage.save).toHaveBeenCalledTimes(1);
    expect(storage.remove).toHaveBeenCalledTimes(1);
    expect(tx.complianceDocument.create).not.toHaveBeenCalled();
  });

  it('blocks reading a driver-profile document via the vehicle document content endpoint', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue({ id: 'driver-1' });
    prisma.complianceDocument.findFirst.mockResolvedValue({
      id: 'document-1',
      driverProfileId: 'driver-1',
      vehicleId: null,
      documentType: 'IDENTITY_PROOF',
      status: 'APPROVED',
      storageKey: '11111111-1111-4111-8111-111111111111',
      mimeType: 'application/pdf',
      sizeBytes: 8,
      expiresAt: null,
      submittedAt: new Date(),
      reviewedAt: new Date(),
      rejectionReason: null,
      replacesDocumentId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.readVehicleDocument('user-1', 'document-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
