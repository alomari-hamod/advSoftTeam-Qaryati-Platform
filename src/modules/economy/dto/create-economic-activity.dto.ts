import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateEconomicActivityDto {
  @IsInt()
  @IsPositive()
  villageId: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsIn(['industry', 'profession'])
  type: 'industry' | 'profession';
}