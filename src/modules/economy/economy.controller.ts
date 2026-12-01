import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Actor } from '../../common/auth/actor';
import type { ActorIdentity } from '../../common/auth/actor';
import { JwtAccessGuard } from '../../common/auth/jwt-access.guard';
import { Roles, RolesGuard } from '../../common/auth/roles.guard';
import { EconomyService } from './economy.service';
import { CreateEconomicActivityDto } from './dto/create-economic-activity.dto';
import { UpdateEconomicActivityDto } from './dto/update-economic-activity.dto';

@ApiTags('Economy')
@ApiNotFoundResponse({ description: 'Village or economic activity not found' })
@Controller('economy')
export class EconomyController {
  constructor(private readonly service: EconomyService) {}

  @Get('villages/:villageId/activities')
  findByVillage(@Param('villageId', ParseUUIDPipe) villageId: string) {
    return this.service.findByVillage(villageId);
  }

  @Post('activities')
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiCreatedResponse({ description: 'Economic activity created' })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  create(@Body() dto: CreateEconomicActivityDto, @Actor() actor: ActorIdentity) {
    return this.service.create(dto, actor);
  }

  @Patch('activities/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEconomicActivityDto, @Actor() actor: ActorIdentity) {
    return this.service.update(id, dto, actor);
  }

  @Delete('activities/:id')
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string, @Actor() actor: ActorIdentity) {
    return this.service.remove(id, actor);
  }
}
