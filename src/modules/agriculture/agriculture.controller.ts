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

import { AgricultureService } from './agriculture.service';
import { CreateCropDto } from './dto/create-crop.dto';
import { UpdateCropDto } from './dto/update-crop.dto';

@Controller('agriculture')
export class AgricultureController {
  constructor(
    private readonly agricultureService: AgricultureService,
  ) {}

  @Get('villages/:villageId/crops')
  findByVillage(
    @Param('villageId', ParseIntPipe) villageId: number,
  ) {
    return this.agricultureService.findByVillage(villageId);
  }

  @Post('crops')
  create(@Body() createCropDto: CreateCropDto) {
    return this.agricultureService.create(createCropDto);
  }

  @Patch('crops/:id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCropDto: UpdateCropDto,
  ) {
    return this.agricultureService.update(id, updateCropDto);
  }

  @Delete('crops/:id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.agricultureService.remove(id);
  }
}