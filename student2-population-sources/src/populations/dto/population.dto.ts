import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBooleanString, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationDto } from '../../common/pagination.dto';

export class CreatePopulationDto {
  @ApiProperty({ example: 2017 })
  @IsInt() @Min(1500) @Max(2100) referenceYear!: number;

  @ApiProperty({ example: 2500, minimum: 0 })
  @IsInt() @Min(0) @Max(2000000000) population!: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID('4') sourceId!: string;

  @ApiPropertyOptional({ example: 'Official published total' })
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

export class UpdatePopulationDto extends PartialType(CreatePopulationDto) {}

export class ListPopulationsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ example: 2017 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1500) @Max(2100) year?: number;

  @ApiPropertyOptional({ example: 'false', enum: ['true', 'false'] })
  @IsOptional() @IsBooleanString() verifiedOnly?: string;

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc';
}
