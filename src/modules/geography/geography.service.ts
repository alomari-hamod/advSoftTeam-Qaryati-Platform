
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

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
