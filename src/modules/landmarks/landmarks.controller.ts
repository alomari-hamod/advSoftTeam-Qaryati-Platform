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

import { LandmarksService } from './landmarks.service';

import {
  CreateLandmarkDto,
  UpdateLandmarkDto,
  ListLandmarksQueryDto,
} from './dto/landmark.dto';

import {
  LandmarkResponseDto,
  LandmarkPageResponseDto,
  DeleteContentResponseDto,
} from '../../common/docs/village-content-response.dto';

@ApiTags('Landmarks')
@ApiBadRequestResponse({
  description: 'Invalid request data',
})
@ApiNotFoundResponse({
  description: 'Village or landmark not found',
})
@Controller()
export class LandmarksController {
  constructor(
    private readonly service: LandmarksService,
  ) {}

  @Get('villages/:villageId/landmarks')
  @ApiOperation({
    summary: 'List village landmarks',
  })
  @ApiOkResponse({
    description: 'Landmarks retrieved',
    type: LandmarkPageResponseDto,
  })
  list(
    @Param('villageId', ParseUUIDPipe) villageId: string,
    @Query() query: ListLandmarksQueryDto,
  ) {
    return this.service.list(villageId, query);
  }

  @Get('landmarks/:id')
  @ApiOperation({
    summary: 'Get a landmark by ID',
  })
  @ApiOkResponse({
    description: 'Landmark retrieved',
    type: LandmarkResponseDto,
  })
  get(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.get(id);
  }

  @Post('villages/:villageId/landmarks')
  @ApiOperation({
    summary: 'Create a landmark',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiCreatedResponse({
    description: 'Landmark created',
    type: LandmarkResponseDto,
  })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  create(
    @Param('villageId', ParseUUIDPipe) villageId: string,
    @Body() dto: CreateLandmarkDto,
    @Actor() actor: ActorIdentity,
  ) {
    return this.service.create(
      villageId,
      dto,
      actor,
    );
  }

  @Patch('landmarks/:id')
  @ApiOperation({
    summary: 'Update a landmark',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiOkResponse({
    description: 'Landmark updated',
    type: LandmarkResponseDto,
  })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLandmarkDto,
    @Actor() actor: ActorIdentity,
  ) {
    return this.service.update(id, dto, actor);
  }

  @Delete('landmarks/:id')
  @ApiOperation({
    summary: 'Delete a landmark',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiOkResponse({
    description: 'Landmark deleted',
    type: DeleteContentResponseDto,
  })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Actor() actor: ActorIdentity,
  ) {
    return this.service.remove(id, actor);
  }
}