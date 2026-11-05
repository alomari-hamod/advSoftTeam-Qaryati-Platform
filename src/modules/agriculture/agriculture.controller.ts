
import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { AgricultureService } from './agriculture.service';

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
}
