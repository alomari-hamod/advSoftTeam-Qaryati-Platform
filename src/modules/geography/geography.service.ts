

import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
 

import { CreateGeographyDto } from './dto/create-geography.dto';
import { UpdateGeographyDto } from './dto/update-geography.dto';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ServiceUnavailableException } from '@nestjs/common';
export interface VillageGeography {
  villageId: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  areaKm2?: number;
}

@Injectable()
export class GeographyService {
  constructor(private readonly httpService: HttpService) {}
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

update(
  villageId: string,
  dto: UpdateGeographyDto,
): VillageGeography {
  if (Object.keys(dto).length === 0) {
    throw new BadRequestException('No fields provided');
  }

  const location = this.findByVillageId(villageId);

  Object.assign(location, dto);

  return location;
}

remove(villageId: string): { message: string } {
  this.findByVillageId(villageId);

  this.locations = this.locations.filter(
    (item) => item.villageId !== villageId,
  );

  return {
    message: 'Geographic information deleted successfully',
  };
}

async searchLocation(name: string) {
  try {
    const response = await firstValueFrom(
      this.httpService.get(
        'https://nominatim.openstreetmap.org/search',
        {
          params: {
            q: `${name}, Palestine`,
            format: 'jsonv2',
            limit: 5,
          },
          headers: {
            'User-Agent': 'QaryatiPlatform/1.0 (academic project)',
            'Accept-Language': 'en',
          },
        },
      ),
    );

    return response.data;
  } catch {
    throw new ServiceUnavailableException(
      'External geography service is unavailable',
    );
  }
}


}
