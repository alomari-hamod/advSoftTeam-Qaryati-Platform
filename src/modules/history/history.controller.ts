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
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';

import { UserRole } from '@prisma/client';

import { Actor } from '../../common/auth/actor';
import type { ActorIdentity } from '../../common/auth/actor';
import { JwtAccessGuard } from '../../common/auth/jwt-access.guard';
import { Roles, RolesGuard } from '../../common/auth/roles.guard';

import { HistoryService } from './history.service';

import {
  CreateHistoricalEventDto,
  UpdateHistoricalEventDto,
  UpdateHistoricalOverviewDto,
  ListHistoricalEventsQueryDto,
} from './dto/history.dto';

import {
  HistoricalOverviewResponseDto,
  HistoricalEventResponseDto,
  HistoricalEventPageResponseDto,
  DeleteContentResponseDto,
} from '../../common/docs/village-content-response.dto';

@ApiTags('History')
@ApiBadRequestResponse({
  description: 'Invalid request data',
})
@ApiNotFoundResponse({
  description: 'Village or historical event not found',
})
@Controller()
export class HistoryController {
  constructor(
    private readonly service: HistoryService,
  ) {}

  @Get('villages/:villageId/history')
  @ApiOperation({
    summary: 'Get village historical overview',
  })
  @ApiOkResponse({
    description: 'Historical overview retrieved',
    type: HistoricalOverviewResponseDto,
  })
  getOverview(
    @Param('villageId', ParseUUIDPipe) villageId: string,
  ) {
    return this.service.getOverview(villageId);
  }

  @Patch('villages/:villageId/history')
  @ApiOperation({
    summary: 'Update village historical overview',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiOkResponse({
    description: 'Historical overview updated',
    type: HistoricalOverviewResponseDto,
  })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  updateOverview(
    @Param('villageId', ParseUUIDPipe) villageId: string,
    @Body() dto: UpdateHistoricalOverviewDto,
    @Actor() actor: ActorIdentity,
  ) {
    return this.service.updateOverview(
      villageId,
      dto,
      actor,
    );
  }

  @Get('villages/:villageId/historical-events')
  @ApiOperation({
    summary: 'List village historical timeline',
  })
  @ApiOkResponse({
    description: 'Historical events retrieved',
    type: HistoricalEventPageResponseDto,
  })
  listEvents(
    @Param('villageId', ParseUUIDPipe) villageId: string,
    @Query() query: ListHistoricalEventsQueryDto,
  ) {
    return this.service.listEvents(villageId, query);
  }

  @Post('villages/:villageId/historical-events')
  @ApiOperation({
    summary: 'Create a historical event',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiCreatedResponse({
    description: 'Historical event created',
    type: HistoricalEventResponseDto,
  })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  createEvent(
    @Param('villageId', ParseUUIDPipe) villageId: string,
    @Body() dto: CreateHistoricalEventDto,
    @Actor() actor: ActorIdentity,
  ) {
    return this.service.createEvent(
      villageId,
      dto,
      actor,
    );
  }

  @Get('historical-events/:id')
  @ApiOperation({
    summary: 'Get a historical event by ID',
  })
  @ApiOkResponse({
    description: 'Historical event retrieved',
    type: HistoricalEventResponseDto,
  })
  getEvent(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.getEvent(id);
  }

  @Patch('historical-events/:id')
  @ApiOperation({
    summary: 'Update a historical event',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiOkResponse({
    description: 'Historical event updated',
    type: HistoricalEventResponseDto,
  })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  updateEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHistoricalEventDto,
    @Actor() actor: ActorIdentity,
  ) {
    return this.service.updateEvent(id, dto, actor);
  }

  @Delete('historical-events/:id')
  @ApiOperation({
    summary: 'Delete a historical event',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiOkResponse({
    description: 'Historical event deleted',
    type: DeleteContentResponseDto,
  })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  deleteEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Actor() actor: ActorIdentity,
  ) {
    return this.service.deleteEvent(id, actor);
  }
}