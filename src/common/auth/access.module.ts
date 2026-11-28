
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { PrismaModule } from '../../prisma/prisma.module';
import { JwtAccessGuard } from './jwt-access.guard';
import { JwtStrategy } from './jwt.strategy';
import { RolesGuard } from './roles.guard';

@Module({
  imports: [
    PrismaModule,
    PassportModule.register({
      defaultStrategy: 'jwt',
      session: false,
    }),
    JwtModule.register({}),
  ],
  providers: [
    JwtStrategy,
    JwtAccessGuard,
    RolesGuard,
  ],
  exports: [
    PassportModule,
    JwtModule,
    JwtAccessGuard,
    RolesGuard,
  ],
})
export class AccessModule {}
