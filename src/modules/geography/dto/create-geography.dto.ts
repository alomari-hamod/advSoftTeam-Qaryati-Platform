
import {
  IsUUID,
  IsNumber,
  IsOptional,
  Min,
  Max,
} from 'class-validator';

export class CreateGeographyDto {
  @IsUUID()
  villageId: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;

  @IsOptional()
  @IsNumber()
  elevation?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  areaKm2?: number;
}
