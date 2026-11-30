import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/auth/access.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { FacilitiesController } from './facilities.controller';
import { FacilitiesService } from './facilities.service';

@Module({
  imports: [PrismaModule, AccessModule],
  controllers: [FacilitiesController],
  providers: [FacilitiesService],
})
export class FacilitiesModule {}
