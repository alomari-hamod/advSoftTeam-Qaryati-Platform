
import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateGeographyDto } from './create-geography.dto';

export class UpdateGeographyDto extends PartialType(
  OmitType(CreateGeographyDto, ['villageId'] as const),
) {}
