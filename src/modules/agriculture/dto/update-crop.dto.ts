import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateCropDto } from './create-crop.dto';

export class UpdateCropDto extends PartialType(
  OmitType(CreateCropDto, ['villageId'] as const),
) {}
