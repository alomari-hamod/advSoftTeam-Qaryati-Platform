
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SourceType, VerificationStatus } from '@prisma/client';

export class PageMetaResponseDto {
  @ApiProperty({ example: 1 }) page!: number;
  @ApiProperty({ example: 20 }) limit!: number;
  @ApiProperty({ example: 1 }) total!: number;
  @ApiProperty({ example: 1 }) totalPages!: number;
}

export class SourceResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'Official Census 2017' }) title!: string;
  @ApiProperty({ example: 'Example Publisher' }) publisher!: string;
  @ApiProperty({ enum: SourceType }) type!: SourceType;
  @ApiPropertyOptional({ example: 'EXAMPLE-2017', nullable: true }) referenceCode?: string | null;
  @ApiPropertyOptional({ nullable: true }) url?: string | null;
  @ApiPropertyOptional({ nullable: true }) publishedYear?: number | null;
  @ApiPropertyOptional({ nullable: true }) citationNote?: string | null;
  @ApiProperty() isActive!: boolean;
  @ApiProperty({ format: 'date-time' }) createdAt!: Date;
  @ApiProperty({ format: 'date-time' }) updatedAt!: Date;
}

export class SourcePageResponseDto {
  @ApiProperty({ type: [SourceResponseDto] }) data!: SourceResponseDto[];
  @ApiProperty({ type: PageMetaResponseDto }) meta!: PageMetaResponseDto;
}

export class SourceCitationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() publisher!: string;
  @ApiProperty({ enum: SourceType }) type!: SourceType;
 @ApiPropertyOptional({
  type: String,
  nullable: true,
  example: 'https://example.com/source',
})
url?: string | null;
  @ApiProperty() isActive!: boolean;
}

export class PopulationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) villageId!: string;
  @ApiProperty({ example: 2017 }) referenceYear!: number;
  @ApiProperty({ example: 2250 }) population!: number;
  @ApiProperty({ format: 'uuid' }) sourceId!: string;
  @ApiProperty({ enum: VerificationStatus }) status!: VerificationStatus;
  @ApiPropertyOptional({ nullable: true }) notes?: string | null;
  @ApiPropertyOptional({ nullable: true }) conflictNote?: string | null;
  @ApiPropertyOptional({ format: 'date-time', nullable: true }) archivedAt?: Date | null;
  @ApiProperty({ type: SourceCitationResponseDto }) source!: SourceCitationResponseDto;
}

export class PopulationPageResponseDto {
  @ApiProperty({ type: [PopulationResponseDto] }) data!: PopulationResponseDto[];
  @ApiProperty({ type: PageMetaResponseDto }) meta!: PageMetaResponseDto;
}

export class PopulationSummaryResponseDto {
  @ApiProperty({ format: 'uuid' }) villageId!: string;
  @ApiProperty() totalRecords!: number;
  @ApiProperty({ nullable: true }) firstYear!: number | null;
  @ApiProperty({ nullable: true }) lastYear!: number | null;
}

export class ArchiveResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: true }) archived!: boolean;
}

export class ErrorBodyDto {
  @ApiProperty({ example: 'BAD_REQUEST' }) code!: string;
  @ApiProperty({ example: 'Request validation failed' }) message!: string;
  @ApiPropertyOptional({ type: [String] }) details?: string[];
  @ApiPropertyOptional({ nullable: true }) requestId?: string | null;
  @ApiProperty() path!: string;
  @ApiProperty({ format: 'date-time' }) timestamp!: string;
}

export class ErrorResponseDto {
  @ApiProperty({ type: ErrorBodyDto }) error!: ErrorBodyDto;
}
