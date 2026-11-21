
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { CreateGeographyDto } from './dto/create-geography.dto';

export interface VillageGeography {
  villageId: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  areaKm2?: number;
}

@Injectable()
export class GeographyService {
  private locations: VillageGeography[] = [];

  create(dto: CreateGeographyDto): VillageGeography {
    const existing = this.locations.find(
      (item) => item.villageId === dto.villageId,
    );

    if (existing) {
      throw new ConflictException(
        'Geographic information already exists for this village',
      );
    }

    const location: VillageGeography = { ...dto };

    this.locations.push(location);

    return location;
  }

  findByVillageId(villageId: string): VillageGeography {
    const location = this.locations.find(
      (item) => item.villageId === villageId,
    );

    if (!location) {
      throw new NotFoundException(
        'Geographic information not found',
      );
    }

    return location;
  }
}
