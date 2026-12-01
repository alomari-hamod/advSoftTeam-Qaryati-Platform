import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Actor } from '../../common/auth/actor';
import type { ActorIdentity } from '../../common/auth/actor';
import { JwtAccessGuard } from '../../common/auth/jwt-access.guard';
import { Roles, RolesGuard } from '../../common/auth/roles.guard';
import { AgricultureService } from './agriculture.service';
import { CreateCropDto } from './dto/create-crop.dto';
import { UpdateCropDto } from './dto/update-crop.dto';

@ApiTags('Agriculture')
@ApiNotFoundResponse({ description: 'Village or crop not found' })
@Controller('agriculture')
export class AgricultureController {
  constructor(private readonly service: AgricultureService) {}

  @Get('villages/:villageId/crops')
  findByVillage(@Param('villageId', ParseUUIDPipe) villageId: string) {
    return this.service.findByVillage(villageId);
  }

  @Post('crops')
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiCreatedResponse({ description: 'Crop created' })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  create(@Body() dto: CreateCropDto, @Actor() actor: ActorIdentity) {
    return this.service.create(dto, actor);
  }

  @Patch('crops/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCropDto, @Actor() actor: ActorIdentity) {
    return this.service.update(id, dto, actor);
  }

  @Delete('crops/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string, @Actor() actor: ActorIdentity) {
    return this.service.remove(id, actor);
  }
}
