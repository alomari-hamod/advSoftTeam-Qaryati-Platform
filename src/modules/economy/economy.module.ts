import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/auth/access.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { EconomyController } from './economy.controller';
import { EconomyService } from './economy.service';

@Module({
  imports: [PrismaModule, AccessModule],
  controllers: [EconomyController],
  providers: [EconomyService],
})
export class EconomyModule {}
