import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateFacilityDto } from './create-facility.dto';

export class UpdateFacilityDto extends PartialType(
  OmitType(CreateFacilityDto, ['villageId'] as const),
) {}
