import {
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ALLOW_ONBOARDING_KEY } from '../decorators/allow-onboarding.decorator.js';
import type { AuthenticatedUser } from '../types/authenticated-user.type.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(@Optional() @Inject(Reflector) private readonly reflector?: Reflector) {
    super();
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const authenticated = (await super.canActivate(context)) as boolean;
    if (!authenticated) {
      return false;
    }

    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) {
      return false;
    }

    if (user.status === 'ACTIVE') {
      return true;
    }

    const allowOnboarding =
      this.reflector?.getAllAndOverride<boolean>(ALLOW_ONBOARDING_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false;

    if (
      allowOnboarding &&
      user.role === 'DRIVER' &&
      (user.status === 'PENDING_VERIFICATION' || user.status === 'REJECTED')
    ) {
      return true;
    }

    throw new ForbiddenException(
      'Driver onboarding approval is required before accessing this resource',
    );
  }
}
