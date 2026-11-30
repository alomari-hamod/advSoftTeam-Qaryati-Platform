import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/auth/access.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { AgricultureController } from './agriculture.controller';
import { AgricultureService } from './agriculture.service';

@Module({
  imports: [PrismaModule, AccessModule],
  controllers: [AgricultureController],
  providers: [AgricultureService],
})
export class AgricultureModule {}
