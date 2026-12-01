import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Actor } from '../../common/auth/actor';
import type { ActorIdentity } from '../../common/auth/actor';
import { JwtAccessGuard } from '../../common/auth/jwt-access.guard';
import { Roles, RolesGuard } from '../../common/auth/roles.guard';
import { FacilitiesService } from './facilities.service';
import { CreateFacilityDto } from './dto/create-facility.dto';
import { UpdateFacilityDto } from './dto/update-facility.dto';

@ApiTags('Facilities')
@ApiNotFoundResponse({ description: 'Village or facility not found' })
@Controller('facilities')
export class FacilitiesController {
  constructor(private readonly service: FacilitiesService) {}

  @Get('villages/:villageId')
  findByVillage(@Param('villageId', ParseUUIDPipe) villageId: string) {
    return this.service.findByVillage(villageId);
  }

  @Post()
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiCreatedResponse({ description: 'Facility created' })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  create(@Body() dto: CreateFacilityDto, @Actor() actor: ActorIdentity) {
    return this.service.create(dto, actor);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateFacilityDto, @Actor() actor: ActorIdentity) {
    return this.service.update(id, dto, actor);
  }

  @Delete(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseUUIDPipe) id: string, @Actor() actor: ActorIdentity) {
    return this.service.remove(id, actor);
  }
}
