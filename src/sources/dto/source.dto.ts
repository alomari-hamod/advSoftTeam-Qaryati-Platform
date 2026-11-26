import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { SourceType } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min } from 'class-validator';
import { PaginationDto } from '../../common/pagination.dto';

export class CreateSourceDto {
  @ApiProperty({ example: 'Palestinian Census 2017' })
  @IsString() @MaxLength(300) title!: string;

  @ApiProperty({ example: 'PCBS' })
  @IsString() @MaxLength(200) publisher!: string;

  @ApiProperty({ enum: SourceType, example: SourceType.CENSUS })
  @IsEnum(SourceType) type!: SourceType;

  @ApiPropertyOptional({ example: 'https://example.org/report' })
  @IsOptional() @IsUrl({ require_protocol: true, protocols: ['http', 'https'] }) url?: string;

  @ApiPropertyOptional({ example: 'PCBS-2017' })
  @IsOptional() @IsString() @MaxLength(120) referenceCode?: string;

  @ApiPropertyOptional({ example: 2017 })
  @IsOptional() @IsInt() @Min(1500) @Max(2100) publishedYear?: number;

  @ApiPropertyOptional({ example: 'Page 8, table 2' })
  @IsOptional() @IsString() @MaxLength(3000) citationNote?: string;
}

export class UpdateSourceDto extends PartialType(CreateSourceDto) {
  @ApiPropertyOptional()
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class ListSourcesQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: SourceType })
  @IsOptional() @IsEnum(SourceType) type?: SourceType;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MaxLength(120) search?: string;
}
