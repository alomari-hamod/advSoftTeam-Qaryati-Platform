
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { PrismaService } from '../../prisma/prisma.service';
import { ActorIdentity } from './actor';

interface JwtPayload {
  sub?: unknown;
  exp?: unknown;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: ['HS256'],
      issuer: process.env.JWT_ISSUER || 'qaryati-auth',
      audience: process.env.JWT_AUDIENCE || 'qaryati-api',
      secretOrKeyProvider: (_request, _token, done) => {
        const secret = process.env.JWT_SECRET;

        if (
          !secret ||
          secret.length < 32 ||
          secret.startsWith('REPLACE_')
        ) {
          return done(new Error('Invalid JWT configuration'));
        }

        return done(null, secret);
      },
    });
  }

  async validate(payload: JwtPayload): Promise<ActorIdentity> {
    if (
      typeof payload.sub !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.sub) ||
      typeof payload.exp !== 'number' ||
      !Number.isFinite(payload.exp)
    ) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        role: true,
        isActive: true,
      },
    });

    if (!user?.isActive) {
      throw new UnauthorizedException(
        'Inactive or missing account',
      );
    }

    return {
      id: user.id,
      role: user.role,
    };
  }
}
