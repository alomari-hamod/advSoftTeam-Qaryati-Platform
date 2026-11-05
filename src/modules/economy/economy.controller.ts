import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';

import { EconomyService } from './economy.service';
import { CreateEconomicActivityDto } from './dto/create-economic-activity.dto';
import { UpdateEconomicActivityDto } from './dto/update-economic-activity.dto';

@Controller('economy')
export class EconomyController {
  constructor(
    private readonly economyService: EconomyService,
  ) {}

  @Get('villages/:villageId/activities')
  findByVillage(
    @Param('villageId', ParseIntPipe) villageId: number,
  ) {
    return this.economyService.findByVillage(villageId);
  }

  @Post('activities')
  create(@Body() dto: CreateEconomicActivityDto) {
    return this.economyService.create(dto);
  }

  @Patch('activities/:id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEconomicActivityDto,
  ) {
    return this.economyService.update(id, dto);
  }

  @Delete('activities/:id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.economyService.remove(id);
  }
}