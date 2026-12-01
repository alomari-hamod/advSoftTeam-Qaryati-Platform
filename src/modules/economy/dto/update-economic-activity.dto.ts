import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateEconomicActivityDto } from './create-economic-activity.dto';

export class UpdateEconomicActivityDto extends PartialType(
  OmitType(CreateEconomicActivityDto, ['villageId'] as const),
) {}
