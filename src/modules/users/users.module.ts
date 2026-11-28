import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AccessModule } from '../../common/auth/access.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [
    PrismaModule,
    AccessModule,
  ],
  controllers: [
    UsersController,
  ],
  providers: [
    UsersService,
  ],
})
export class UsersModule {}