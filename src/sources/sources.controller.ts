
import {
  Body, Controller, Get, Param, ParseUUIDPipe,
  Patch, Post, Query, Res, UseGuards
} from '@nestjs/common';
import {
  ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse,
  ApiCreatedResponse, ApiForbiddenResponse,
  ApiNotFoundResponse, ApiOkResponse,
  ApiOperation, ApiTags, ApiUnauthorizedResponse
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';

import { Actor } from '../common/auth/actor';
import type { ActorIdentity } from '../common/auth/actor';
import { JwtAccessGuard } from '../common/auth/jwt-access.guard';
import { Roles, RolesGuard } from '../common/auth/roles.guard';
import {
  CreateSourceDto, ListSourcesQueryDto, UpdateSourceDto
} from './dto/source.dto';
import { SourcesService } from './sources.service';
import {
  ErrorResponseDto, SourcePageResponseDto, SourceResponseDto
} from '../common/docs/response.dto';

@ApiTags('sources')
@ApiBadRequestResponse({ type: ErrorResponseDto })
@ApiNotFoundResponse({ type: ErrorResponseDto })
@ApiConflictResponse({ type: ErrorResponseDto })
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@ApiForbiddenResponse({ type: ErrorResponseDto })
@Controller('sources')
export class SourcesController {
  constructor(private readonly service: SourcesService) {}

  @Get()
  @ApiOperation({ summary: 'Search and list source references' })
  @ApiOkResponse({ type: SourcePageResponseDto })
  list(@Query() query: ListSourcesQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: SourceResponseDto })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(id);
  }

  @Post()
  @ApiCreatedResponse({ type: SourceResponseDto })
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  create(
    @Body() dto: CreateSourceDto,
    @Actor() actor: ActorIdentity,
    @Res({ passthrough: true }) res: Response
  ) {
    return this.service.create(dto, actor, this.getRequestId(res));
  }

  @Patch(':id')
  @ApiOkResponse({ type: SourceResponseDto })
  @ApiBearerAuth()
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSourceDto,
    @Actor() actor: ActorIdentity,
    @Res({ passthrough: true }) res: Response
  ) {
    return this.service.update(
      id,
      dto,
      actor,
      this.getRequestId(res)
    );
  }

  private getRequestId(res: Response): string | null {
    const value = res.getHeader('x-request-id');
    return value == null ? null : String(value);
  }
}
