import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { ActorIdentity } from './actor';

/** Minimal verifier adapter. Student 3 owns token issuance, account lifecycle and full RBAC. */
@Injectable()
export class JwtAccessGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{ headers: { authorization?: string }; actor?: ActorIdentity }>();
    const match = /^Bearer\s+([^\s]+)$/i.exec(req.headers.authorization ?? '');
    if (!match || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('REPLACE_')) {
      throw new UnauthorizedException('A valid Bearer token is required');
    }
    let payload: { sub?: unknown };
    try {
      payload = await this.jwt.verifyAsync<{ sub?: unknown }>(match[1], {
        secret: process.env.JWT_SECRET,
        issuer: process.env.JWT_ISSUER ?? 'qaryati-auth',
        audience: process.env.JWT_AUDIENCE ?? 'qaryati-api',
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    if (typeof payload.sub !== 'string' || !/^[a-f0-9-]{36}$/i.test(payload.sub)) {
      throw new UnauthorizedException('Invalid token subject');
    }
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, role: true, isActive: true } });
    if (!user?.isActive) throw new UnauthorizedException('Inactive or missing account');
    req.actor = { id: user.id, role: user.role }; // Never trust a user-controlled role claim.
    return true;
  }
}
