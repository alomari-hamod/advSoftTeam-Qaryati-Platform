import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiOperation, ApiQuery, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Actor } from '../../common/auth/actor';
import type { ActorIdentity } from '../../common/auth/actor';
import { JwtAccessGuard } from '../../common/auth/jwt-access.guard';
import { Roles, RolesGuard } from '../../common/auth/roles.guard';
import { GeographyService } from './geography.service';
import { CreateGeographyDto } from './dto/create-geography.dto';
import { UpdateGeographyDto } from './dto/update-geography.dto';

@ApiTags('Geography')
@Controller('geography')
export class GeographyController {
  constructor(private readonly service: GeographyService) {}

  @Get('search')
  @ApiOperation({ summary: 'Search for settlements using OpenStreetMap Nominatim' })
  @ApiQuery({ name: 'name', required: true, type: String })
  searchLocation(@Query('name') name: string) {
    if (!name?.trim()) throw new BadRequestException('Village name is required');
    return this.service.searchLocation(name.trim());
  }

  @Get('villages/:villageId')
  findByVillageId(@Param('villageId', ParseUUIDPipe) villageId: string) {
    return this.service.findByVillageId(villageId);
  }

  @Post()
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiCreatedResponse({ description: 'Geographic information created' })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  create(@Body() dto: CreateGeographyDto, @Actor() actor: ActorIdentity) {
    return this.service.create(dto, actor);
  }

  @Patch('villages/:villageId')
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  update(@Param('villageId', ParseUUIDPipe) villageId: string, @Body() dto: UpdateGeographyDto, @Actor() actor: ActorIdentity) {
    return this.service.update(villageId, dto, actor);
  }

  @Delete('villages/:villageId')
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('villageId', ParseUUIDPipe) villageId: string, @Actor() actor: ActorIdentity) {
    return this.service.remove(villageId, actor);
  }
}
