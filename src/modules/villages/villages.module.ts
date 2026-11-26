
import { Module } from '@nestjs/common';

import { VillagesController } from './villages.controller';
import { VillagesPrismaService } from './villages.prisma.service';
import { AccessModule } from '../../common/auth/access.module';

@Module({
  imports: [AccessModule],
  controllers: [VillagesController],
  providers: [VillagesPrismaService],
})
export class VillagesModule {}
