
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';

import { ActorIdentity } from './actor';

export const Roles = (...roles: UserRole[]) =>
  SetMetadata('allowed_roles', roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<UserRole[]>(
      'allowed_roles',
      [context.getHandler(), context.getClass()],
    );

    if (!allowed?.length) {
      return false;
    }

    const actor = context.switchToHttp().getRequest<{
      actor?: ActorIdentity;
    }>().actor;

    if (!actor || !allowed.includes(actor.role)) {
      throw new ForbiddenException(
        'Insufficient permissions',
      );
    }

    return true;
  }
}
