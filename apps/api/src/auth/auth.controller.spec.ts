import { describe, expect, it, jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import { AuthController } from './auth.controller.js';
import type { AuthService } from './auth.service.js';
import type { AuthenticatedUser } from './types/authenticated-user.type.js';

describe('AuthController logout', () => {
  function createController() {
    const logoutMock = jest
      .fn<AuthService['logout']>()
      .mockResolvedValue({ message: 'Logged out successfully' });

    const authService = {
      logout: logoutMock,
    } as unknown as AuthService;

    const configService = {
      get: jest.fn(),
    } as unknown as ConfigService;

    const controller = new AuthController(authService, configService);
    return { controller, logoutMock };
  }

  it('passes authenticated user.id to AuthService.logout', async () => {
    const { controller, logoutMock } = createController();
    const user: AuthenticatedUser = {
      id: 'driver-user-id',
      email: 'driver@example.com',
      role: 'DRIVER',
      status: 'ACTIVE',
    };

    const result = await controller.logout(user);

    expect(logoutMock).toHaveBeenCalledTimes(1);
    expect(logoutMock).toHaveBeenCalledWith('driver-user-id');
    expect(result).toEqual({ message: 'Logged out successfully' });
  });

  it('rejects undefined or id-less authenticated payloads without calling AuthService.logout', () => {
    const { controller, logoutMock } = createController();

    expect(() => controller.logout(undefined)).toThrow(UnauthorizedException);
    expect(() =>
      controller.logout({ sub: 'legacy-sub' } as unknown as AuthenticatedUser),
    ).toThrow(UnauthorizedException);
    expect(() =>
      controller.logout({
        id: '   ',
        email: 'driver@example.com',
        role: 'DRIVER',
        status: 'ACTIVE',
      }),
    ).toThrow(UnauthorizedException);

    expect(logoutMock).not.toHaveBeenCalled();
  });
});
