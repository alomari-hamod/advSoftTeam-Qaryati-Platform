import { ApiProperty } from '@nestjs/swagger';
import { LandmarkType } from '@prisma/client';

import {
  PageMetaResponseDto,
  SourceCitationResponseDto,
} from './response.dto';

export class VillageContentPageMetaResponseDto
  extends PageMetaResponseDto {

  @ApiProperty({ example: 10 })
  declare limit: number;
}
export class HistoricalOverviewResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'سبسطية' })
  nameAr!: string;

  @ApiProperty({ type: String, nullable: true })
  nameEn!: string | null;

  @ApiProperty({ type: String, nullable: true })
  historicalOverview!: string | null;
}

export class VillageContentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  villageId!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
  })
  sourceId!: string | null;

  @ApiProperty({
    type: SourceCitationResponseDto,
    nullable: true,
  })
  source!: SourceCitationResponseDto | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
  })
  createdAt!: Date;
}

export class HistoricalEventResponseDto
  extends VillageContentResponseDto {

  @ApiProperty({ example: 'Historical event' })
  title!: string;

  @ApiProperty({
    type: Number,
    example: 1948,
    nullable: true,
  })
  eventYear!: number | null;
}

export class HeritageItemResponseDto
  extends VillageContentResponseDto {

  @ApiProperty({ example: 'Traditional Crafts' })
  category!: string;

  @ApiProperty({ example: 'Traditional Embroidery' })
  name!: string;
}

export class LandmarkResponseDto
  extends VillageContentResponseDto {

  @ApiProperty({ example: 'Historical Mosque' })
  name!: string;

  @ApiProperty({
    enum: LandmarkType,
    example: LandmarkType.RELIGIOUS,
  })
  type!: LandmarkType;

  @ApiProperty({
    type: String,
    example: '32.2211',
    nullable: true,
  })
  latitude!: string | null;

  @ApiProperty({
    type: String,
    example: '35.2544',
    nullable: true,
  })
  longitude!: string | null;
}

export class HistoricalEventPageResponseDto {
  @ApiProperty({ type: [HistoricalEventResponseDto] })
  data!: HistoricalEventResponseDto[];

  @ApiProperty({
    type: VillageContentPageMetaResponseDto,
  })
  meta!: VillageContentPageMetaResponseDto;
}

export class HeritagePageResponseDto {
  @ApiProperty({ type: [HeritageItemResponseDto] })
  data!: HeritageItemResponseDto[];

  @ApiProperty({
    type: VillageContentPageMetaResponseDto,
  })
  meta!: VillageContentPageMetaResponseDto;
}

export class LandmarkPageResponseDto {
  @ApiProperty({ type: [LandmarkResponseDto] })
  data!: LandmarkResponseDto[];

  @ApiProperty({
    type: VillageContentPageMetaResponseDto,
  })
  meta!: VillageContentPageMetaResponseDto;
}

export class DeleteContentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: true })
  deleted!: boolean;
}