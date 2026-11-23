
import {
  IsNotEmpty,
  IsArray,
  ArrayMaxSize,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateVillageDto {
  @ApiProperty({
    description: 'Village name in Arabic',
    example: 'سبسطية',
    maxLength: 150,
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nameAr: string;

  @ApiPropertyOptional({
    description: 'Village name in English',
    example: 'Sebastia',
    maxLength: 150,
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nameEn?: string;

  @ApiProperty({
    description: 'Governorate of the village',
    example: 'نابلس',
    maxLength: 150,
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  governorate: string;

  @ApiPropertyOptional({
    description: 'Alternative village names',
    example: ['Sabastiya'],
    type: [String],
    maxItems: 20,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(150, { each: true })
  alternativeNames?: string[];

  @ApiPropertyOptional({
    description: 'Historical village names',
    example: ['Samaria'],
    type: [String],
    maxItems: 20,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(150, { each: true })
  historicalNames?: string[];

  @ApiPropertyOptional({
    description: 'Origin or meaning of the village name',
    example: 'The origin of the name is documented in historical sources.',
    maxLength: 1000,
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  nameOrigin?: string;
}
