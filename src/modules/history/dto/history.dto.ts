import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsUUID,
  MaxLength,
  Min,
  Max,
  IsIn,
  ValidateIf,
} from 'class-validator';

export class UpdateHistoricalOverviewDto {
  @ApiProperty({
    example: 'The village has a long historical and cultural heritage.',
    maxLength: 20000,
    nullable: true,
  })
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(20000)
  historicalOverview!: string | null;
}

export class CreateHistoricalEventDto {
  @ApiProperty({
    example: 'Establishment of the village school',
    maxLength: 200,
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({
    example: 'The first school was established in the village.',
    maxLength: 10000,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiPropertyOptional({
    example: 1935,
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  @Min(-10000)
  @Max(9999)
  eventYear?: number | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  sourceId?: string | null;
}

export class UpdateHistoricalEventDto {
  @ApiPropertyOptional({
    maxLength: 200,
  })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    maxLength: 10000,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ApiPropertyOptional({
    example: 1948,
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  @Min(-10000)
  @Max(9999)
  eventYear?: number | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  sourceId?: string | null;
}

export class ListHistoricalEventsQueryDto {
  @ApiPropertyOptional({
    default: 1,
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page: number = 1;

  @ApiPropertyOptional({
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;

  @ApiPropertyOptional({
    example: 1948,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-10000)
  @Max(9999)
  year?: number;

  @ApiPropertyOptional({
    enum: ['asc', 'desc'],
    default: 'asc',
  })
  @IsIn(['asc', 'desc'])
  order: 'asc' | 'desc' = 'asc';
}