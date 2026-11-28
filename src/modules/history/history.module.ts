import { Module } from '@nestjs/common';

import { PrismaModule } from '../../prisma/prisma.module';
import { AccessModule } from '../../common/auth/access.module';

import { HistoryController } from './history.controller';
import { HistoryService } from './history.service';

@Module({
  imports: [
    PrismaModule,
    AccessModule,
  ],
  controllers: [
    HistoryController,
  ],
  providers: [
    HistoryService,
  ],
})
export class HistoryModule {}