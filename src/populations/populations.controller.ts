
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { UserRole } from '@prisma/client';
import { Actor } from '../common/auth/actor';
import type { ActorIdentity } from '../common/auth/actor';
import { JwtAccessGuard } from '../common/auth/jwt-access.guard';
import { Roles, RolesGuard } from '../common/auth/roles.guard';
import {
  CreatePopulationDto,
  ListPopulationsQueryDto,
  UpdatePopulationDto,
} from './dto/population.dto';

import { PopulationsService } from './populations.service';

import {
  ArchiveResponseDto,
  ErrorResponseDto,
  PopulationPageResponseDto,
  PopulationResponseDto,
  PopulationSummaryResponseDto,
} from '../common/docs/response.dto';

@ApiTags('populations')
@ApiBadRequestResponse({ type: ErrorResponseDto })
@ApiNotFoundResponse({ type: ErrorResponseDto })
@ApiConflictResponse({ type: ErrorResponseDto })
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@ApiForbiddenResponse({ type: ErrorResponseDto })
@Controller()
export class PopulationsController {
  constructor(private readonly service: PopulationsService) {}

  @Get('villages/:villageId/populations')
  @ApiOperation({ summary: 'List population history for one village' })
  @ApiOkResponse({ type: PopulationPageResponseDto })
  list(
    @Param('villageId', ParseUUIDPipe) villageId: string,
    @Query() query: ListPopulationsQueryDto,
  ) {
    return this.service.list(villageId, query);
  }

  @Get('villages/:villageId/populations/summary')
  @ApiOperation({
    summary: 'Population history aggregate (parameterized raw SQL)',
  })
  @ApiOkResponse({ type: PopulationSummaryResponseDto })
  summary(@Param('villageId', ParseUUIDPipe) villageId: string) {
    return this.service.summary(villageId);
  }

  @Get('population-records/:id')
  @ApiOkResponse({ type: PopulationResponseDto })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(id);
  }

  @Post('villages/:villageId/populations')
  @ApiCreatedResponse({ type: PopulationResponseDto })
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  create(
    @Param('villageId', ParseUUIDPipe) villageId: string,
    @Body() dto: CreatePopulationDto,
    @Actor() actor: ActorIdentity,
    @Headers('x-request-id') requestId?: string,
  ) {
    return this.service.create(villageId, dto, actor, requestId);
  }

  @Patch('population-records/:id')
  @ApiOkResponse({ type: PopulationResponseDto })
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePopulationDto,
    @Actor() actor: ActorIdentity,
    @Headers('x-request-id') requestId?: string,
  ) {
    return this.service.update(id, dto, actor, requestId);
  }

  @Patch('population-records/:id/verify')
  @ApiOkResponse({ type: PopulationResponseDto })
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.REVIEWER)
  verify(
    @Param('id', ParseUUIDPipe) id: string,
    @Actor() actor: ActorIdentity,
    @Headers('x-request-id') requestId?: string,
  ) {
    return this.service.verify(id, actor, requestId);
  }

  @Delete('population-records/:id')
  @ApiOkResponse({ type: ArchiveResponseDto })
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  archive(
    @Param('id', ParseUUIDPipe) id: string,
    @Actor() actor: ActorIdentity,
    @Headers('x-request-id') requestId?: string,
  ) {
    return this.service.archive(id, actor, requestId);
  }
}
