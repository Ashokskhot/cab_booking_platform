
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';

import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterCompanyDto } from './dto/register-company.dto.js';
import type { RegisterDriverDto } from './dto/register-driver.dto.js';
import type { RefreshTokenDto } from './dto/refresh-token.dto.js';

describe('AuthService', () => {
  let authService: AuthService;

  let prismaMock: {
    user: {
      findUnique: ReturnType<typeof jest.fn>;
      create: ReturnType<typeof jest.fn>;
    };
    refreshToken: {
      create: ReturnType<typeof jest.fn>;
      findUnique: ReturnType<typeof jest.fn>;
      updateMany: ReturnType<typeof jest.fn>;
    };
    $transaction: ReturnType<typeof jest.fn>;
  };

  let txMock!: {
      user: {
          findUnique: ReturnType<typeof jest.fn>;
          create: ReturnType<typeof jest.fn>;
      };
      refreshToken: {
          findUnique: ReturnType<typeof jest.fn>;
          updateMany: ReturnType<typeof jest.fn>;
          create: ReturnType<typeof jest.fn>;
      };
      $queryRaw: ReturnType<typeof jest.fn>;
  };

  let jwtMock: {
    signAsync: ReturnType<typeof jest.fn>;
  };

  let configMock: {
    get: ReturnType<typeof jest.fn>;
    getOrThrow: ReturnType<typeof jest.fn>;
  };

  const activeCompanyUser = {
    id: 'company-user-id',
    email: 'company@example.com',
    passwordHash: '',
    role: 'TRAVEL_COMPANY',
    status: 'ACTIVE',
  };

  beforeEach(() => {
    txMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      refreshToken: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      $queryRaw: jest
        .fn<() => Promise<{ id: string }[]>>()
        .mockResolvedValue([
          { id: 'refresh-token-id' },
        ]),
    };

    prismaMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(
        async (
          callback: (tx: typeof txMock) => Promise<unknown>,
        ) => callback(txMock),
      ),
    };

    jwtMock = {
      signAsync: jest.fn(async () => 'mock-access-token'),
    };

    configMock = {
      get: jest.fn((key: string) => {
        if (key === 'jwtRefreshExpiresInDays') {
          return 7;
        }

        if (key === 'JWT_ACCESS_EXPIRES_IN') {
          return '15m';
        }

        return undefined;
      }),
      getOrThrow: jest.fn(() => 'test-secret'),
    };

    authService = new AuthService(
      prismaMock as unknown as PrismaService,
      configMock as unknown as ConfigService,
      jwtMock as unknown as JwtService,
    );
  });

  describe('registerCompany', () => {
    it('should register a company successfully', async () => {
      txMock.user.findUnique.mockResolvedValue(null);
      txMock.user.create.mockResolvedValue({
        id: 'company-user-id',
        email: 'company@example.com',
        role: 'TRAVEL_COMPANY',
        status: 'PENDING_APPROVAL',
        createdAt: new Date(),
        company: { id: 'company-id' },
      });

      const dto: RegisterCompanyDto = {
        companyName: 'ABC Travels',
        registrationNumber: 'REG123',
        email: ' COMPANY@EXAMPLE.COM ',
        password: 'Password@123',
        phone: '9876543210',
        address: 'Pune, Maharashtra',
      };

      const result = await authService.registerCompany(dto);

      expect(result).toEqual({
        message: 'Registration successful. Awaiting super admin approval.',
      });

      expect(txMock.user.findUnique).toHaveBeenCalledWith({
          where: {
          email: 'company@example.com',
        },
      });

      expect(txMock.user.create).toHaveBeenCalledTimes(1);

      const createCall = txMock.user.create.mock.calls[0]?.[0];

      expect(createCall.data.email).toBe('company@example.com');
      expect(createCall.data.role).toBe('TRAVEL_COMPANY');
      expect(createCall.data.status).toBe('PENDING_APPROVAL');

      expect(createCall.data.company.create).toEqual({
        name: 'ABC Travels',
        registrationNumber: 'REG123',
        phone: '9876543210',
        address: 'Pune, Maharashtra',
        contactPerson: null,
        contactEmail: null,
      });

      const passwordValid = await argon2.verify(
        createCall.data.passwordHash,
        dto.password,
      );

      expect(passwordValid).toBe(true);
    });
  });

  describe('registerDriver', () => {
    it('should register a driver successfully', async () => {
      txMock.user.findUnique.mockResolvedValue(null);
      txMock.user.create.mockResolvedValue({});

      const dto: RegisterDriverDto = {
        name: 'John Driver',
        email: 'DRIVER@EXAMPLE.COM',
        password: 'Password@123',
        phone: '9876543210',
      };

      const result = await authService.registerDriver(dto);

      expect(result).toEqual({
        message: 'Registration successful. Driver verification pending.',
      });

      expect(txMock.user.findUnique).toHaveBeenCalledWith({
        where: {
          email: 'driver@example.com',
        },
      });

      expect(txMock.user.create).toHaveBeenCalledTimes(1);

      const createCall = txMock.user.create.mock.calls[0]?.[0];

      expect(createCall.data.email).toBe('driver@example.com');
      expect(createCall.data.role).toBe('DRIVER');
      expect(createCall.data.status).toBe('PENDING_VERIFICATION');

      expect(createCall.data.driverProfile.create).toEqual({
        name: 'John Driver',
        phone: '9876543210',
        onboardingStatus: 'PENDING_SUBMISSION',
      });

      const passwordValid = await argon2.verify(
        createCall.data.passwordHash,
        dto.password,
      );

      expect(passwordValid).toBe(true);
    });
  });

  describe('login', () => {
    it('should login an active user successfully', async () => {
      const passwordHash = await argon2.hash('Password@123');

      prismaMock.user.findUnique.mockResolvedValue({
        ...activeCompanyUser,
        passwordHash,
      });

      prismaMock.refreshToken.create.mockResolvedValue({});

      const dto: LoginDto = {
        email: 'COMPANY@EXAMPLE.COM',
        password: 'Password@123',
      };

      const beforeLogin = Date.now();
      const result = await authService.login(dto);

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.refreshToken).toBeDefined();
      expect(result.expiresIn).toBe('15m');

      expect(result.user).toEqual({
        id: 'company-user-id',
        email: 'company@example.com',
        role: 'TRAVEL_COMPANY',
        status: 'ACTIVE',
      });

      expect(jwtMock.signAsync).toHaveBeenCalledTimes(1);

      expect(prismaMock.refreshToken.create).toHaveBeenCalledTimes(1);

      const createCall = prismaMock.refreshToken.create.mock.calls[0]?.[0];

      const expectedExpiry =
        beforeLogin + 7 * 24 * 60 * 60 * 1000;

      expect(createCall.data.expiresAt.getTime()).toBeGreaterThanOrEqual(
        expectedExpiry,
      );

      expect(createCall.data.expiresAt.getTime()).toBeLessThanOrEqual(
        expectedExpiry + 1000,
      );
    });

    it('should reject an invalid password', async () => {
      const passwordHash = await argon2.hash('CorrectPassword@123');

      prismaMock.user.findUnique.mockResolvedValue({
        ...activeCompanyUser,
        passwordHash,
      });

      const dto: LoginDto = {
        email: 'company@example.com',
        password: 'WrongPassword@123',
      };

      await expect(authService.login(dto)).rejects.toThrow(
        UnauthorizedException,
      );

      expect(jwtMock.signAsync).not.toHaveBeenCalled();
      expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
    });

    it('should reject a pending company account', async () => {
      const passwordHash = await argon2.hash('Password@123');

      prismaMock.user.findUnique.mockResolvedValue({
        ...activeCompanyUser,
        passwordHash,
        status: 'PENDING_APPROVAL',
      });

      const dto: LoginDto = {
        email: 'company@example.com',
        password: 'Password@123',
      };

      await expect(authService.login(dto)).rejects.toThrow(
        UnauthorizedException,
      );

      expect(jwtMock.signAsync).not.toHaveBeenCalled();
    });

    it('should reject a suspended account', async () => {
      const passwordHash = await argon2.hash('Password@123');

      prismaMock.user.findUnique.mockResolvedValue({
        ...activeCompanyUser,
        passwordHash,
        status: 'SUSPENDED',
      });

      const dto: LoginDto = {
        email: 'company@example.com',
        password: 'Password@123',
      };

      await expect(authService.login(dto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should allow a PENDING_VERIFICATION driver to log in for onboarding', async () => {
      const passwordHash = await argon2.hash('Password@123');
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'driver-user-id',
        email: 'driver@example.com',
        passwordHash,
        role: 'DRIVER',
        status: 'PENDING_VERIFICATION',
      });
      prismaMock.refreshToken.create.mockResolvedValue({});

      const result = await authService.login({
        email: 'driver@example.com',
        password: 'Password@123',
      });

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.user.status).toBe('PENDING_VERIFICATION');
    });

    it('should allow a REJECTED driver to log in for onboarding resubmission', async () => {
      const passwordHash = await argon2.hash('Password@123');
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'driver-user-id',
        email: 'driver@example.com',
        passwordHash,
        role: 'DRIVER',
        status: 'REJECTED',
      });
      prismaMock.refreshToken.create.mockResolvedValue({});

      const result = await authService.login({
        email: 'driver@example.com',
        password: 'Password@123',
      });

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.user.status).toBe('REJECTED');
    });

    it('should reject a SUSPENDED driver on login', async () => {
      const passwordHash = await argon2.hash('Password@123');
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'driver-user-id',
        email: 'driver@example.com',
        passwordHash,
        role: 'DRIVER',
        status: 'SUSPENDED',
      });

      await expect(
        authService.login({
          email: 'driver@example.com',
          password: 'Password@123',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('loginWeb', () => {
    it('authenticates active Super Admin and issues a ten-minute access token', async () => {
      const passwordHash = await argon2.hash('Password@123');
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeCompanyUser,
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
        passwordHash,
      });
      prismaMock.refreshToken.create.mockResolvedValue({});

      const result = await authService.loginWeb({
        email: 'ADMIN@EXAMPLE.COM',
        password: 'Password@123',
      });

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.expiresIn).toBe('10m');
      expect(result.user.role).toBe('SUPER_ADMIN');
      expect(jwtMock.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'access' }),
        { expiresIn: '10m' },
      );
    });

    it.each([
      { role: 'TRAVEL_COMPANY', status: 'ACTIVE' },
      { role: 'DRIVER', status: 'ACTIVE' },
      { role: 'SUPER_ADMIN', status: 'SUSPENDED' },
      { role: 'SUPER_ADMIN', status: 'PENDING_VERIFICATION' },
    ])('rejects $role account with $status status', async ({ role, status }) => {
      const passwordHash = await argon2.hash('Password@123');
      prismaMock.user.findUnique.mockResolvedValue({
        ...activeCompanyUser,
        role,
        status,
        passwordHash,
      });

      await expect(
        authService.loginWeb({
          email: 'admin@example.com',
          password: 'Password@123',
        }),
      ).rejects.toThrow(UnauthorizedException);
      expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
      expect(jwtMock.signAsync).not.toHaveBeenCalled();
    });
  });

  describe('refreshTokens', () => {
    const oldRefreshToken = 'old-refresh-token';

    const activeRefreshTokenRecord = {
      id: 'refresh-token-id',
      userId: 'company-user-id',
      familyId: 'refresh-family-1',
      tokenHash: 'mock-token-hash',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      createdAt: new Date(),
    };

    const refreshDto: RefreshTokenDto = {
      refreshToken: oldRefreshToken,
    };

    it('should rotate a valid refresh token successfully', async () => {
      txMock.refreshToken.findUnique.mockResolvedValue(
        activeRefreshTokenRecord,
      );

      txMock.user.findUnique.mockResolvedValue(activeCompanyUser);

      txMock.refreshToken.updateMany.mockResolvedValue({
        count: 1,
      });

      txMock.refreshToken.create.mockResolvedValue({});

      const beforeRotation = Date.now();
      const result = await authService.refreshTokens(refreshDto);

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.refreshToken).toBeDefined();
      expect(result.refreshToken).not.toBe(oldRefreshToken);

      expect(result.user.id).toBe('company-user-id');

      expect(txMock.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'refresh-token-id',
            revokedAt: null,
          }),
        }),
      );

      expect(txMock.refreshToken.create).toHaveBeenCalledTimes(1);

      expect(txMock.refreshToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'company-user-id',
          familyId: 'refresh-family-1',
          tokenHash: expect.any(String),
          expiresAt: expect.any(Date),
        }),
      });

      const createdTokenData = txMock.refreshToken.create.mock.calls[0]?.[0];
      expect(createdTokenData.data.expiresAt).toBeInstanceOf(Date);

      const expectedExpiry = beforeRotation + 7 * 24 * 60 * 60 * 1000;
      expect(createdTokenData.data.expiresAt.getTime()).toBeGreaterThanOrEqual(
        expectedExpiry,
      );

      expect(createdTokenData.data.expiresAt.getTime()).toBeLessThanOrEqual(
        expectedExpiry + 1000,
      );

      expect(jwtMock.signAsync).toHaveBeenCalledTimes(1);
    });

    it('should use the configured refresh-token expiry during rotation', async () => {
      configMock.get.mockImplementation((key: string) => {
        if (key === 'jwtRefreshExpiresInDays') return 30;
        if (key === 'JWT_ACCESS_EXPIRES_IN') return '15m';
        return undefined;
      });

      txMock.refreshToken.findUnique.mockResolvedValue(
        activeRefreshTokenRecord,
      );
      txMock.user.findUnique.mockResolvedValue(activeCompanyUser);
      txMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      txMock.refreshToken.create.mockResolvedValue({});

      const beforeRotation = Date.now();

      await authService.refreshTokens(refreshDto);

      const createCall = txMock.refreshToken.create.mock.calls[0]?.[0];
      const actualExpiry = createCall.data.expiresAt.getTime();

      const expectedExpiry =
        beforeRotation + 30 * 24 * 60 * 60 * 1000;

      expect(actualExpiry).toBeGreaterThanOrEqual(expectedExpiry);
      expect(actualExpiry).toBeLessThanOrEqual(expectedExpiry + 1000);
    });

    it('should reject an unknown refresh token', async () => {
      txMock.refreshToken.findUnique.mockResolvedValue(null);

      await expect(
        authService.refreshTokens(refreshDto),
      ).rejects.toThrow(UnauthorizedException);

      expect(txMock.refreshToken.create).not.toHaveBeenCalled();
    });

    it('should revoke only the affected session family when a revoked token is reused', async () => {
      txMock.refreshToken.findUnique.mockResolvedValue({
        ...activeRefreshTokenRecord,
        revokedAt: new Date(),
      });

      txMock.refreshToken.updateMany.mockResolvedValue({
        count: 2,
      });

      await expect(
        authService.refreshTokens(refreshDto),
      ).rejects.toThrow(
        'Refresh token reuse detected. Please log in again.',
      );

      expect(txMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          familyId: 'refresh-family-1',
          revokedAt: null,
        },
        data: {
          revokedAt: expect.any(Date),
        },
      });

      expect(txMock.refreshToken.create).not.toHaveBeenCalled();
      expect(jwtMock.signAsync).not.toHaveBeenCalled();
    });

    it('should reject an expired refresh token', async () => {
      txMock.refreshToken.findUnique.mockResolvedValue({
        ...activeRefreshTokenRecord,
        expiresAt: new Date(Date.now() - 60_000),
      });

      await expect(
        authService.refreshTokens(refreshDto),
      ).rejects.toThrow('Refresh token expired');

      expect(txMock.refreshToken.create).not.toHaveBeenCalled();
    });

    it('should reject refresh when another request already consumed the token', async () => {
      txMock.refreshToken.findUnique
        .mockResolvedValueOnce(activeRefreshTokenRecord)
        .mockResolvedValueOnce({
          ...activeRefreshTokenRecord,
          revokedAt: new Date(),
        });

      txMock.user.findUnique.mockResolvedValue(activeCompanyUser);

      txMock.refreshToken.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        authService.refreshTokens(refreshDto),
      ).rejects.toThrow(
        'Refresh token reuse detected. Please log in again.',
      );

      expect(txMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          familyId: 'refresh-family-1',
          revokedAt: null,
        },
        data: {
          revokedAt: expect.any(Date),
        },
      });

      expect(txMock.refreshToken.create).not.toHaveBeenCalled();
      expect(jwtMock.signAsync).not.toHaveBeenCalled();
    });

    it('should revoke sessions when an account is suspended', async () => {
      txMock.refreshToken.findUnique.mockResolvedValue(
        activeRefreshTokenRecord,
      );

      txMock.user.findUnique.mockResolvedValue({
        ...activeCompanyUser,
        status: 'SUSPENDED',
      });

      txMock.refreshToken.updateMany.mockResolvedValue({
        count: 2,
      });

      await expect(
        authService.refreshTokens(refreshDto),
      ).rejects.toThrow('Account is unavailable');

      expect(txMock.refreshToken.create).not.toHaveBeenCalled();
      expect(jwtMock.signAsync).not.toHaveBeenCalled();
    });
  });

  describe('refreshWebSession', () => {
    const refreshDto: RefreshTokenDto = {
      refreshToken: 'old-refresh-token',
    };

    const activeRefreshTokenRecord = {
      id: 'refresh-token-id',
      userId: 'company-user-id',
      familyId: 'refresh-family-1',
      tokenHash: 'mock-token-hash',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      createdAt: new Date(),
    };

    it('rotates only active Super Admin sessions', async () => {
      txMock.refreshToken.findUnique.mockResolvedValue(activeRefreshTokenRecord);
      txMock.user.findUnique.mockResolvedValue({
        ...activeCompanyUser,
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
      });
      txMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      txMock.refreshToken.create.mockResolvedValue({});

      const result = await authService.refreshWebSession(refreshDto);

      expect(result.expiresIn).toBe('10m');
      expect(result.user.role).toBe('SUPER_ADMIN');
      expect(txMock.refreshToken.create).toHaveBeenCalledTimes(1);
    });

    it('rejects non-admin refresh without consuming the mobile refresh token', async () => {
      txMock.refreshToken.findUnique.mockResolvedValue(activeRefreshTokenRecord);
      txMock.user.findUnique.mockResolvedValue(activeCompanyUser);

      await expect(
        authService.refreshWebSession(refreshDto),
      ).rejects.toThrow(UnauthorizedException);
      expect(txMock.refreshToken.updateMany).not.toHaveBeenCalled();
      expect(txMock.refreshToken.create).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('should revoke all active refresh tokens for a user', async () => {
      prismaMock.refreshToken.updateMany.mockResolvedValue({
        count: 2,
      });

      const result = await authService.logout('company-user-id');

      expect(result).toEqual({ message: 'Logged out successfully' });
      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          userId: 'company-user-id',
          revokedAt: null,
        },
        data: {
          revokedAt: expect.any(Date),
        },
      });
    });

    it('should throw UnauthorizedException and skip updateMany when userId is missing or blank', async () => {
      await expect(
        authService.logout(undefined as unknown as string),
      ).rejects.toThrow(UnauthorizedException);
      await expect(authService.logout('')).rejects.toThrow(UnauthorizedException);
      await expect(authService.logout('   ')).rejects.toThrow(
        UnauthorizedException,
      );

      expect(prismaMock.refreshToken.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('logoutWebSession', () => {
    it('revokes only the supplied browser refresh token', async () => {
      const { createHash } = await import('node:crypto');
      prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      const token = 'browser-refresh-token';

      await authService.logoutWebSession(token);

      expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          tokenHash: createHash('sha256').update(token).digest('hex'),
          revokedAt: null,
        },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });
});
