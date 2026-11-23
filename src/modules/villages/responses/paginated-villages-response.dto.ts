
import { ApiProperty } from '@nestjs/swagger';
import { VillageResponseDto } from './village-response.dto';

export class PaginationMetaDto {
  @ApiProperty({ example: 25 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}

export class PaginatedVillagesResponseDto {
  @ApiProperty({
    type: [VillageResponseDto],
    description: 'List of villages in the current page',
  })
  data: VillageResponseDto[];

  @ApiProperty({
    type: PaginationMetaDto,
    description: 'Pagination information',
  })
  meta: PaginationMetaDto;
}
