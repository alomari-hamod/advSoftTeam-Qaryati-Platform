
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateVillageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nameAr: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  nameEn?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  governorate: string;
}
