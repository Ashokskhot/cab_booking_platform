import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';

import type { AuthenticatedUser } from '../types/authenticated-user.type.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JwtPayload } from '../types/jwt-payload.type.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService, private readonly prisma: PrismaService) {
     const secret = configService.get<string>('JWT_ACCESS_SECRET');

    if (!secret) {
      throw new Error('JWT_ACCESS_SECRET is not configured');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: secret,
      ignoreExpiration: false,
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    // Refresh tokens must never authenticate API requests.
    if (
      !payload ||
      payload.type !== 'access' ||
      typeof payload.sub !== 'string'
    ) {
      throw new UnauthorizedException('Invalid access token');
    }
    
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (user.status === 'SUSPENDED') {
      throw new UnauthorizedException('Account is suspended');
    }

    if (user.role === 'SUPER_ADMIN' && user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is unavailable');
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
      throw new UnauthorizedException('Account is unavailable');
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role as 'SUPER_ADMIN' | 'TRAVEL_COMPANY' | 'DRIVER',
      status: user.status as 'PENDING_APPROVAL' | 'PENDING_VERIFICATION' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED',
    };
  }
}
