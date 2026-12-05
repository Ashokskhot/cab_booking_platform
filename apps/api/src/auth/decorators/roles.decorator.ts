import { SetMetadata, applyDecorators } from '@nestjs/common';

export const Roles = (...roles: string[]) => applyDecorators(SetMetadata('roles', roles));
