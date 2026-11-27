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

import { HeritageService } from './heritage.service';

import {
  CreateHeritageItemDto,
  UpdateHeritageItemDto,
  ListHeritageQueryDto,
} from './dto/heritage.dto';

import {
  HeritageItemResponseDto,
  HeritagePageResponseDto,
  DeleteContentResponseDto,
} from '../../common/docs/village-content-response.dto';

@ApiTags('Heritage')
@ApiBadRequestResponse({
  description: 'Invalid request data',
})
@ApiNotFoundResponse({
  description: 'Village or heritage item not found',
})
@Controller()
export class HeritageController {
  constructor(
    private readonly service: HeritageService,
  ) {}

  @Get('villages/:villageId/heritage')
  @ApiOperation({
    summary: 'List village heritage items',
  })
  @ApiOkResponse({
    description: 'Heritage items retrieved',
    type: HeritagePageResponseDto,
  })
  list(
    @Param('villageId', ParseUUIDPipe) villageId: string,
    @Query() query: ListHeritageQueryDto,
  ) {
    return this.service.list(villageId, query);
  }

  @Get('heritage-items/:id')
  @ApiOperation({
    summary: 'Get a heritage item by ID',
  })
  @ApiOkResponse({
    description: 'Heritage item retrieved',
    type: HeritageItemResponseDto,
  })
  get(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.get(id);
  }

  @Post('villages/:villageId/heritage')
  @ApiOperation({
    summary: 'Create a heritage item',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiCreatedResponse({
    description: 'Heritage item created',
    type: HeritageItemResponseDto,
  })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  create(
    @Param('villageId', ParseUUIDPipe) villageId: string,
    @Body() dto: CreateHeritageItemDto,
    @Actor() actor: ActorIdentity,
  ) {
    return this.service.create(
      villageId,
      dto,
      actor,
    );
  }

  @Patch('heritage-items/:id')
  @ApiOperation({
    summary: 'Update a heritage item',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiOkResponse({
    description: 'Heritage item updated',
    type: HeritageItemResponseDto,
  })
  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHeritageItemDto,
    @Actor() actor: ActorIdentity,
  ) {
    return this.service.update(id, dto, actor);
  }

  @Delete('heritage-items/:id')
  @ApiOperation({
    summary: 'Delete a heritage item',
  })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  @ApiConflictResponse()
  @ApiOkResponse({
    description: 'Heritage item deleted',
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