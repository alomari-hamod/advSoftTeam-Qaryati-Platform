
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { GeographyService } from './geography.service';

@Controller('geography')
export class GeographyController {
  constructor(
    private readonly geographyService: GeographyService,
  ) {}

  @Get('villages/:villageId')
  findByVillageId(
    @Param('villageId', new ParseUUIDPipe())
    villageId: string,
  ) {
    return this.geographyService.findByVillageId(villageId);
  }
}
