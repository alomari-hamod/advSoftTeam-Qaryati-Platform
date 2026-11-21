
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';

import { GeographyService } from './geography.service';
import { CreateGeographyDto } from './dto/create-geography.dto';

@Controller('geography')
export class GeographyController {
  constructor(
    private readonly geographyService: GeographyService,
  ) {}

  @Post()
  create(@Body() dto: CreateGeographyDto) {
    return this.geographyService.create(dto);
  }

  @Get('villages/:villageId')
  findByVillageId(
    @Param('villageId', new ParseUUIDPipe())
    villageId: string,
  ) {
    return this.geographyService.findByVillageId(villageId);
  }
}
