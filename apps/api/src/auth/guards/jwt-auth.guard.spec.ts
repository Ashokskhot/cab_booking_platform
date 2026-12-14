import { describe, expect, it, jest } from '@jest/globals';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ALLOW_ONBOARDING_KEY } from '../decorators/allow-onboarding.decorator.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

describe('JwtAuthGuard', () => {
  function createContext(user: unknown, allowOnboarding = false) {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) =>
        key === ALLOW_ONBOARDING_KEY ? allowOnboarding : undefined,
      ),
    } as unknown as Reflector;

    const guard = new JwtAuthGuard(reflector);
    jest
      .spyOn(
        Object.getPrototypeOf(JwtAuthGuard.prototype) as {
          canActivate: (ctx: ExecutionContext) => Promise<boolean>;
        },
        'canActivate',
      )
      .mockResolvedValue(true);

    const context = {
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;

    return { guard, context };
  }

  it('allows ACTIVE users on all protected endpoints', async () => {
    const { guard, context } = createContext(
      { id: 'u1', email: 'a@b.com', role: 'DRIVER', status: 'ACTIVE' },
      false,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('denies PENDING_VERIFICATION drivers on non-onboarding routes by default', async () => {
    const { guard, context } = createContext(
      {
        id: 'u1',
        email: 'd@b.com',
        role: 'DRIVER',
        status: 'PENDING_VERIFICATION',
      },
      false,
    );

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it('denies REJECTED drivers on non-onboarding routes by default', async () => {
    const { guard, context } = createContext(
      { id: 'u1', email: 'd@b.com', role: 'DRIVER', status: 'REJECTED' },
      false,
    );

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it('allows PENDING_VERIFICATION and REJECTED drivers on @AllowOnboarding() routes', async () => {
    for (const status of ['PENDING_VERIFICATION', 'REJECTED'] as const) {
      const { guard, context } = createContext(
        { id: 'u1', email: 'd@b.com', role: 'DRIVER', status },
        true,
      );
      await expect(guard.canActivate(context)).resolves.toBe(true);
    }
  });

  it('denies non-ACTIVE TRAVEL_COMPANY even if @AllowOnboarding() is set', async () => {
    const { guard, context } = createContext(
      {
        id: 'u1',
        email: 'c@b.com',
        role: 'TRAVEL_COMPANY',
        status: 'PENDING_APPROVAL',
      },
      true,
    );

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });
});
