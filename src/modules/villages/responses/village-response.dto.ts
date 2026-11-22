
import {
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';

export class VillageResponseDto {
  @ApiProperty({
    description: 'Unique village identifier',
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    example: 'سبسطية',
  })
  nameAr: string;

  @ApiPropertyOptional({
    example: 'Sebastia',
  })
  nameEn?: string;

  @ApiProperty({
    example: 'نابلس',
  })
  governorate: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['Sabastiya'],
  })
  alternativeNames?: string[];

  @ApiPropertyOptional({
    type: [String],
    example: ['Samaria'],
  })
  historicalNames?: string[];

  @ApiPropertyOptional({
    example: 'Historical origin of the village name',
  })
  nameOrigin?: string;
}
