import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AccessModule } from '../../common/auth/access.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { GeographyController } from './geography.controller';
import { GeographyService } from './geography.service';

@Module({
  imports: [
    PrismaModule,
    AccessModule,
    HttpModule.register({ timeout: 5000, maxRedirects: 3 }),
  ],
  controllers: [GeographyController],
  providers: [GeographyService],
})
export class GeographyModule {}
