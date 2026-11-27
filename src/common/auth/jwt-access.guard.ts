
import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { ActorIdentity } from './actor';

@Injectable()
export class JwtAccessGuard extends AuthGuard('jwt') {
  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      user?: ActorIdentity;
      actor?: ActorIdentity;
    }>();

    const authorization = request.headers.authorization ?? '';

    if (!/^Bearer\s+([^\s]+)$/i.test(authorization)) {
      throw new UnauthorizedException(
        'A valid Bearer token is required',
      );
    }

    const authenticated = await super.canActivate(context);

    if (!authenticated || !request.user) {
      throw new UnauthorizedException(
        'Invalid or expired access token',
      );
    }

    request.actor = request.user;

    return true;
  }
}
