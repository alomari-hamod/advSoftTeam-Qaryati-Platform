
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
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiQuery,
  ApiParam,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';

import { VillagesService } from './villages.service';
import { CreateVillageDto } from './dto/create-village.dto';
import { UpdateVillageDto } from './dto/update-village.dto';

@ApiTags('Villages')
@Controller('villages')
export class VillagesController {
  constructor(
    private readonly villagesService: VillagesService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new village',
    description: 'Creates a village with identity and administrative information.',
  })
  @ApiBody({ type: CreateVillageDto })
  @ApiResponse({ status: 201, description: 'Village created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid village data' })
  @ApiResponse({ status: 409, description: 'Village already exists in this governorate' })
  create(@Body() dto: CreateVillageDto) {
    return this.villagesService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all villages',
    description: 'Search, filter, sort, and paginate villages.',
  })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'governorate', required: false, type: String })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: ['asc', 'desc'],
    description: 'Sort by Arabic village name',
  })
  @ApiResponse({ status: 200, description: 'Villages retrieved successfully' })
  @ApiResponse({ status: 400, description: 'Invalid pagination or sorting parameters' })
  findAll(
    @Query('search') search?: string,
    @Query('governorate') governorate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sort') sort?: string,
  ) {
    return this.villagesService.findAll(
      search,
      governorate,
      page,
      limit,
      sort,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get village by ID' })
  @ApiParam({ name: 'id', description: 'Village UUID', type: String })
  @ApiResponse({ status: 200, description: 'Village found' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 404, description: 'Village not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.villagesService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update village information' })
  @ApiParam({ name: 'id', description: 'Village UUID', type: String })
  @ApiBody({ type: UpdateVillageDto })
  @ApiResponse({ status: 200, description: 'Village updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid request data or UUID' })
  @ApiResponse({ status: 404, description: 'Village not found' })
  @ApiResponse({ status: 409, description: 'Duplicate village detected' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVillageDto,
  ) {
    return this.villagesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a village' })
  @ApiParam({ name: 'id', description: 'Village UUID', type: String })
  @ApiResponse({ status: 200, description: 'Village deleted successfully' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 404, description: 'Village not found' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.villagesService.remove(id);
  }
}
