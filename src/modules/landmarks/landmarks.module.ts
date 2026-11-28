import { Module } from '@nestjs/common';

import { PrismaModule } from '../../prisma/prisma.module';
import { AccessModule } from '../../common/auth/access.module';

import { LandmarksController } from './landmarks.controller';
import { LandmarksService } from './landmarks.service';

@Module({
  imports: [
    PrismaModule,
    AccessModule,
  ],
  controllers: [
    LandmarksController,
  ],
  providers: [
    LandmarksService,
  ],
})
export class LandmarksModule {}