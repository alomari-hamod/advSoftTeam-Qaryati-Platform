import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';

import { VillagesService } from './villages.service';
import { CreateVillageDto } from './dto/create-village.dto';
import { UpdateVillageDto } from './dto/update-village.dto';

@Controller('villages')
export class VillagesController {
  constructor(
    private readonly villagesService: VillagesService,
  ) {}

  @Post()
  create(@Body() dto: CreateVillageDto) {
    return this.villagesService.create(dto);
  }

  @Get()
  findAll(@Query('search') search?: string) {
    return this.villagesService.findAll(search);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.villagesService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVillageDto,
  ) {
    return this.villagesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.villagesService.remove(id);
  }
}