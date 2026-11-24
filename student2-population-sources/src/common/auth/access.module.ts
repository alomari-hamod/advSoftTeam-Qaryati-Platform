
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { JwtAccessGuard } from './jwt-access.guard';
import { RolesGuard } from './roles.guard';

@Module({
  imports: [
    JwtModule.register({}),
  ],

  providers: [
    JwtAccessGuard,
    RolesGuard,
  ],

  exports: [
    JwtModule,
    JwtAccessGuard,
    RolesGuard,
  ],
})
export class AccessModule {}
