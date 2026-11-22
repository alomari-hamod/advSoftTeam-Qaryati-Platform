
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { CreateGeographyDto } from './dto/create-geography.dto';
import { UpdateGeographyDto } from './dto/update-geography.dto';

export interface VillageGeography {
  villageId: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  areaKm2?: number;
}

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  category?: string;
  type?: string;
}

@Injectable()
export class GeographyService {
  private readonly locations: VillageGeography[] = [];

  constructor(private readonly httpService: HttpService) {}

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
    const index = this.locations.findIndex(
      (item) => item.villageId === villageId,
    );

    if (index === -1) {
      throw new NotFoundException(
        'Geographic information not found',
      );
    }

    this.locations.splice(index, 1);

    return {
      message: 'Geographic information deleted successfully',
    };
  }

  async searchLocation(name: string) {
    const searchName = name?.trim();
    const villageAliases: Record<string, string> = {
  jayyus: 'جيوس',
  jayyous: 'جيوس',
};

const normalizedName = searchName?.toLowerCase();
const queryName =
  villageAliases[normalizedName] ?? searchName;

    if (!searchName) {
      throw new BadRequestException(
        'Location name is required',
      );
    }

    let results: NominatimResult[];

    try {
      const response = await firstValueFrom(
        this.httpService.get<NominatimResult[]>(
          'https://nominatim.openstreetmap.org/search',
          {
            params: {
             q: queryName,
              countrycodes: 'ps',
              format: 'jsonv2',
              addressdetails: 1,
              limit: 20,
            },
            headers: {
              'User-Agent':
                'QaryatiPlatform/1.0 (academic project)',
              'Accept-Language': 'en',
            },
          },
        ),
      );

      results = response.data;
    } catch {
      throw new ServiceUnavailableException(
        'External location search service is unavailable',
      );
    }

    // Keep only cities, towns, villages and hamlets.
    const allowedTypes = [
      'city',
      'town',
      'village',
      'hamlet',
    ];

    const settlements = results.filter(
      (place) =>
        place.category === 'place' &&
        allowedTypes.includes(place.type ?? ''),
    );

    return {
      totalResults: results.length,
      matchingSettlements: settlements.length,
      results: settlements.map((place) => ({
        placeId: place.place_id,
        name: place.display_name,
        latitude: Number(place.lat),
        longitude: Number(place.lon),
        category: place.category,
        type: place.type,
      })),
    };
  }
}
