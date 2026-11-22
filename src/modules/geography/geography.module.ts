
import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { GeographyController } from './geography.controller';
import { GeographyService } from './geography.service';

@Module({
  imports: [
    HttpModule.register({
      timeout: 5000,
      maxRedirects: 3,
    }),
  ],
  controllers: [GeographyController],
  providers: [GeographyService],
})
export class GeographyModule {}
