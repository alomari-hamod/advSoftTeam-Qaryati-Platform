import {
  IsInt,
  IsNotEmpty,
  IsPositive,
  IsString,
} from 'class-validator';

export class CreateCropDto {
  @IsInt()
  @IsPositive()
  villageId: number;

  @IsString()
  @IsNotEmpty()
  name: string;
}