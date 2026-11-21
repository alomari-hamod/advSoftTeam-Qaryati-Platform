
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';

import { GeographyService } from './geography.service';
import { CreateGeographyDto } from './dto/create-geography.dto';
import { UpdateGeographyDto } from './dto/update-geography.dto';

@Controller('geography')
export class GeographyController {
  constructor(
    private readonly geographyService: GeographyService,
  ) {}

  // Add geographic information
  @Post()
  create(@Body() dto: CreateGeographyDto) {
    return this.geographyService.create(dto);
  }

  // Get geographic information by village ID
  @Get('villages/:villageId')
  findByVillageId(
    @Param('villageId', new ParseUUIDPipe()) villageId: string,
  ) {
    return this.geographyService.findByVillageId(villageId);
  }

  // Update geographic information
  @Patch('villages/:villageId')
  update(
    @Param('villageId', new ParseUUIDPipe()) villageId: string,
    @Body() dto: UpdateGeographyDto,
  ) {
    return this.geographyService.update(villageId, dto);
  }

  // Delete geographic information
  @Delete('villages/:villageId')
  remove(
    @Param('villageId', new ParseUUIDPipe()) villageId: string,
  ) {
    return this.geographyService.remove(villageId);
  }
}
