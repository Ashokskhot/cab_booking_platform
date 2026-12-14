import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  AdminAuditAction,
  AdminAuditTargetEntity,
} from '../generated/prisma/enums.js';
import * as argon2 from 'argon2';
import { LoginDto } from './dto/login.dto.js';
import { RegisterCompanyDto } from './dto/register-company.dto.js';
import { RegisterDriverDto } from './dto/register-driver.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { JwtPayload } from './types/jwt-payload.type.js';
import { ConfigService } from '@nestjs/config';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import type { UserRole, UserStatus } from '../generated/prisma/enums.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  private getRefreshTokenTtlMs(): number {
    const expiresInDays =
      this.configService.get<number>('jwtRefreshExpiresInDays') ?? 7;

    return expiresInDays * 24 * 60 * 60 * 1000;
  }

  async registerCompany(dto: RegisterCompanyDto): Promise<{ message: string }> {
    await this.createCompanyAccount(dto);
    return { message: 'Registration successful. Awaiting super admin approval.' };
  }

  async createCompanyForAdmin(
    dto: RegisterCompanyDto & {
      contactPerson?: string;
      contactEmail?: string;
    },
    actorUserId: string,
  ) {
    const user = await this.createCompanyAccount(dto, actorUserId);
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      company: user.company,
    };
  }

  private async createCompanyAccount(
    dto: RegisterCompanyDto & {
      contactPerson?: string;
      contactEmail?: string;
    },
    actorUserId?: string,
  ) {
    const email = dto.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw actorUserId
        ? new ConflictException('Email already registered')
        : new UnauthorizedException('Email already registered');
    }
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existingUser = await tx.user.findUnique({ where: { email } });
        if (existingUser) {
          throw actorUserId
            ? new ConflictException('Email already registered')
            : new UnauthorizedException('Email already registered');
        }

        const user = await tx.user.create({
          data: {
            email,
            passwordHash,
            role: 'TRAVEL_COMPANY',
            status: 'PENDING_APPROVAL',
            company: {
              create: {
                name: dto.companyName.trim(),
                registrationNumber: dto.registrationNumber?.trim() || null,
                phone: dto.phone.trim(),
                address: dto.address.trim(),
                contactPerson: dto.contactPerson?.trim() || null,
                contactEmail: dto.contactEmail?.trim().toLowerCase() || null,
              },
            },
          },
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            createdAt: true,
            company: { select: { id: true } },
          },
        });

        if (actorUserId && user.company) {
          await tx.adminAuditLog.create({
            data: {
              actorUserId,
              targetUserId: user.id,
              targetEntity: AdminAuditTargetEntity.COMPANY,
              targetEntityId: user.company.id,
              action: AdminAuditAction.COMPANY_CREATED_BY_ADMIN,
              details: null,
            },
          });
        }

        return user;
      });
    } catch (error) {
      if (
        actorUserId &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Email or company identifier is already registered',
        );
      }
      throw error;
    }
  }

  async registerDriver(dto: RegisterDriverDto): Promise<{ message: string }> {
    await this.createDriverAccount(dto);
    return { message: 'Registration successful. Driver verification pending.' };
  }

  async createDriverForAdmin(
    dto: RegisterDriverDto,
    actorUserId: string,
  ) {
    const user = await this.createDriverAccount(dto, actorUserId);
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      driverProfile: user.driverProfile,
    };
  }

  private async createDriverAccount(
    dto: RegisterDriverDto,
    actorUserId?: string,
  ) {
    const email = dto.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw actorUserId
        ? new ConflictException('Email already registered')
        : new UnauthorizedException('Email already registered');
    }
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existingUser = await tx.user.findUnique({ where: { email } });
        if (existingUser) {
          throw actorUserId
            ? new ConflictException('Email already registered')
            : new UnauthorizedException('Email already registered');
        }

        const user = await tx.user.create({
          data: {
            email,
            passwordHash,
            role: 'DRIVER',
            status: 'PENDING_VERIFICATION',
            driverProfile: {
              create: {
                name: dto.name.trim(),
                phone: dto.phone.trim(),
                onboardingStatus: 'PENDING_SUBMISSION',
              },
            },
          },
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            createdAt: true,
            driverProfile: { select: { id: true } },
          },
        });

        if (actorUserId && user.driverProfile) {
          await tx.adminAuditLog.create({
            data: {
              actorUserId,
              targetUserId: user.id,
              targetEntity: AdminAuditTargetEntity.DRIVER_PROFILE,
              targetEntityId: user.driverProfile.id,
              action: AdminAuditAction.DRIVER_CREATED_BY_ADMIN,
              details: null,
            },
          });
        }

        return user;
      });
    } catch (error) {
      if (
        actorUserId &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.authenticateUser(dto, false);
    return this.issueSession(
      user,
      this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m',
    );
  }

  async loginWeb(dto: LoginDto) {
    const user = await this.authenticateUser(dto, true);
    return this.issueSession(user, '10m');
  }

  private async authenticateUser(dto: LoginDto, adminWebOnly: boolean) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    
    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.status === 'SUSPENDED') {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (
      adminWebOnly &&
      (user.role !== 'SUPER_ADMIN' || user.status !== 'ACTIVE')
    ) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.role === 'SUPER_ADMIN' && user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.role === 'TRAVEL_COMPANY' && user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (
      user.role === 'DRIVER' &&
      user.status !== 'ACTIVE' &&
      user.status !== 'PENDING_VERIFICATION' &&
      user.status !== 'REJECTED'
    ) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return user;
  }

  private async issueSession(
    user: {
      id: string;
      email: string;
      role: UserRole;
      status: UserStatus;
    },
    expiresIn: string,
  ) {
    const payload: JwtPayload = {
      sub: user.id,
      role: user.role,
      status: user.status,
      type: 'access',
    };
    const accessToken = await this.signJwt(payload, expiresIn);
    const refreshToken = await this.generateRefreshToken(user.id);
    return {
      accessToken,
      refreshToken,
      expiresIn,
      user: { id: user.id, email: user.email, role: user.role, status: user.status },
    };
  }

  async refreshTokens(dto: RefreshTokenDto) {
    return this.rotateRefreshToken(dto, false);
  }

  async refreshWebSession(dto: RefreshTokenDto) {
    return this.rotateRefreshToken(dto, true);
  }

  private async rotateRefreshToken(dto: RefreshTokenDto, adminWebOnly: boolean) {
    const tokenHash = createHash('sha256')
      .update(dto.refreshToken)
      .digest('hex');

    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      // Lock the refresh-token row to serialize concurrent refresh attempts.
      const lockedTokens = await tx.$queryRaw<
        { id: string }[]
      >`
        SELECT id
        FROM refresh_tokens
        WHERE token_hash = ${tokenHash}
        FOR UPDATE
      `;

      if (lockedTokens.length === 0) {
        return { status: 'invalid' as const };
      }

      const tokenRecord = await tx.refreshToken.findUnique({
        where: { id: lockedTokens[0]!.id },
      });

      if (!tokenRecord) {
        return { status: 'invalid' as const };
      }

      // A revoked token is being reused.
      // Revoke every remaining active session for this user.
      if (tokenRecord.revokedAt) {
        await tx.refreshToken.updateMany({
          where: {
            familyId: tokenRecord.familyId,
            revokedAt: null,
          },
          data: {
            revokedAt: now,
          },
        });

        return { status: 'reused' as const };
      }

      if (tokenRecord.expiresAt <= now) {
        return { status: 'expired' as const };
      }

      const user = await tx.user.findUnique({
        where: { id: tokenRecord.userId },
      });

      if (!user) {
        return { status: 'account-unavailable' as const };
      }

      if (
        adminWebOnly &&
        (user.role !== 'SUPER_ADMIN' || user.status !== 'ACTIVE')
      ) {
        return { status: 'account-unavailable' as const };
      }

      const accountUnavailable =
        user.status === 'SUSPENDED' ||
        (user.role === 'SUPER_ADMIN' && user.status !== 'ACTIVE') ||
        (user.role === 'TRAVEL_COMPANY' && user.status !== 'ACTIVE') ||
        (user.role === 'DRIVER' &&
          user.status !== 'ACTIVE' &&
          user.status !== 'PENDING_VERIFICATION' &&
          user.status !== 'REJECTED');

      if (accountUnavailable) {
        await tx.refreshToken.updateMany({
          where: {
            userId: user.id,
            revokedAt: null,
          },
          data: {
            revokedAt: now,
          },
        });

        return { status: 'account-unavailable' as const };
      }

      // Atomically consume the existing token.
      const consumed = await tx.refreshToken.updateMany({
        where: {
          id: tokenRecord.id,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          revokedAt: now,
        },
      });

      if (consumed.count !== 1) {
        // Another request may have consumed this token.
        const latestRecord = await tx.refreshToken.findUnique({
          where: { id: tokenRecord.id },
        });

        if (latestRecord?.revokedAt) {
          await tx.refreshToken.updateMany({
            where: {
              familyId: tokenRecord.familyId,
              revokedAt: null,
            },
            data: {
              revokedAt: now,
            },
          });

          return { status: 'reused' as const };
        }

        return { status: 'expired' as const };
      }

      // Generate and persist the replacement token in this transaction.
      const newRefreshToken = randomBytes(64).toString('base64url');

      const newTokenHash = createHash('sha256')
        .update(newRefreshToken)
        .digest('hex');

      await tx.refreshToken.create({
        data: {
          userId: user.id,
          familyId: tokenRecord.familyId,
          tokenHash: newTokenHash,
          expiresAt: new Date(
            now.getTime() + this.getRefreshTokenTtlMs(),
          ),
        },
      });

      return {
        status: 'success' as const,
        user,
        refreshToken: newRefreshToken,
      };
    });

    // Throw outside the transaction so reuse-triggered revocation commits.
    if (result.status !== 'success') {
      const messages = {
        invalid: 'Invalid refresh token',
        reused: 'Refresh token reuse detected. Please log in again.',
        expired: 'Refresh token expired',
        'account-unavailable': 'Account is unavailable',
      };

      throw new UnauthorizedException(messages[result.status]);
    }

    const { user, refreshToken } = result;

    const payload: JwtPayload = {
      sub: user.id,
      role: user.role,
      status: user.status,
      type: 'access',
    };

    const expiresIn = adminWebOnly
      ? '10m'
      : this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m';

    const accessToken = await this.signJwt(payload, expiresIn);

    return {
      accessToken,
      refreshToken,
      expiresIn,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    };
  }

  async logout(userId: string): Promise<{ message: string }> {
    if (typeof userId !== 'string' || userId.trim().length === 0) {
      throw new UnauthorizedException('Authenticated user ID is required');
    }

    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return { message: 'Logged out successfully' };
  }

  async logoutWebSession(refreshToken?: string): Promise<void> {
    if (!refreshToken) return;

    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async signJwt(payload: JwtPayload, expiresIn: string): Promise<string> {
    return this.jwtService.signAsync(payload, {
      expiresIn: expiresIn as JwtSignOptions['expiresIn'],
    });
  }

  private async generateRefreshToken(userId: string): Promise<string> {
    const token = randomBytes(64).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const familyId = randomUUID();

    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash,
        expiresAt: new Date(Date.now() + this.getRefreshTokenTtlMs()),
      },
    });
    return token;
  }
}
