import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FacilityType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

function normalizeFacilityType(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const normalized = value.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (normalized === 'COMMUNITY') return FacilityType.COMMUNITY_CENTER;
  return normalized;
}

export class CreateFacilityDto {
  @ApiProperty({ format: 'uuid', example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  villageId!: string;

  @ApiProperty({ example: 'Village Primary School', maxLength: 200 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ enum: FacilityType, example: FacilityType.SCHOOL, description: 'Accepts lowercase or uppercase enum values; community is normalized to COMMUNITY_CENTER.' })
  @Transform(({ value }) => normalizeFacilityType(value))
  @IsEnum(FacilityType)
  type!: FacilityType;

  @ApiPropertyOptional({ maxLength: 10000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string | null;
}
