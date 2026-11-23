import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';
import { CreateVillageDto } from './dto/create-village.dto';
import { UpdateVillageDto } from './dto/update-village.dto';

export interface Village {
  id: string;
  nameAr: string;
  nameEn?: string;
  governorate: string;
  alternativeNames?: string[];
  historicalNames?: string[];
  nameOrigin?: string;
}
@Injectable()
export class VillagesService {
  private villages: Village[] = [];

  // Create a new village
create(dto: CreateVillageDto): Village {
  const normalize = (value: string): string =>
    value.trim().toLocaleLowerCase();

  const duplicate = this.villages.some(
    (village) =>
      normalize(village.nameAr) === normalize(dto.nameAr) &&
      normalize(village.governorate) ===
        normalize(dto.governorate),
  );

  if (duplicate) {
    throw new ConflictException(
      'Village already exists in this governorate',
    );
  }

  const village: Village = {
    id: randomUUID(),
    ...dto,
  };

  this.villages.push(village);

  return village;
}
  // Get all villages or search by name
findAll(search?: string, governorate?: string): Village[];

findAll(
  search: string | undefined,
  governorate: string | undefined,
  page: string | undefined,
  limit: string | undefined,
  sort?: string,
): {
  data: Village[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};
findAll(
  search?: string,
  governorate?: string,
  page?: string,
  limit?: string,
  sort?: string,
) {

  let results = [...this.villages];
  // Search by village names
  if (search?.trim()) {
    const keyword = search.trim().toLowerCase();

    results = results.filter((village) => {
      const names = [
        village.nameAr,
        village.nameEn,
        ...(village.alternativeNames ?? []),
        ...(village.historicalNames ?? []),
      ];

      return names.some((name) =>
        name?.toLowerCase().includes(keyword),
      );
    });
  }
  // Filter by governorate
  if (governorate?.trim()) {
    const keyword = governorate.trim().toLowerCase();

    results = results.filter(
      (village) =>
        village.governorate.toLowerCase() === keyword,
    );
  }
  // Return array for requests without pagination
  if (page === undefined && limit === undefined) {
    return results;
  }
  const pageNumber = page === undefined ? 1 : Number(page);
  const limitNumber = limit === undefined ? 10 : Number(limit);

  if (
    !Number.isSafeInteger(pageNumber) ||
    pageNumber < 1 ||
    !Number.isSafeInteger(limitNumber) ||
    limitNumber < 1 ||
    limitNumber > 100
  ) {
    throw new BadRequestException(
      'page must be a positive integer and limit must be between 1 and 100',
    );
  }
if (sort !== undefined) {
  if (sort !== 'asc' && sort !== 'desc') {
    throw new BadRequestException(
      'sort must be asc or desc',
    );
  }
  results.sort((a, b) => {
    const comparison = a.nameAr.localeCompare(
      b.nameAr,
      'ar',
    );
    return sort === 'desc' ? -comparison : comparison;
  });
}
  const total = results.length;
  const startIndex = (pageNumber - 1) * limitNumber;

  return {
    data: results.slice(startIndex, startIndex + limitNumber),
    meta: {
      total,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(total / limitNumber),
    },
  };
}
  // Get one village by ID
  findOne(id: string): Village {
    const village = this.villages.find(
      (village) => village.id === id,
    );

    if (!village) {
      throw new NotFoundException('Village not found');
    }

    return village;
  }

  // Update village information
update(id: string, dto: UpdateVillageDto): Village {
  if (Object.keys(dto).length === 0) {
    throw new BadRequestException('No fields provided');
  }
  const village = this.findOne(id);
  const normalize = (value: string): string =>
    value.trim().toLocaleLowerCase();
  const newName = dto.nameAr ?? village.nameAr;
  const newGovernorate = dto.governorate ?? village.governorate;
  const duplicate = this.villages.some(
    (other) =>
      other.id !== id &&
      normalize(other.nameAr) === normalize(newName) &&
      normalize(other.governorate) === normalize(newGovernorate),
  );
  if (duplicate) {
    throw new ConflictException(
      'Village already exists in this governorate',
    );
  }
  Object.assign(village, dto);
  return village;
}
  // Delete a village
  remove(id: string): { message: string } {
    this.findOne(id);

    this.villages = this.villages.filter(
      (village) => village.id !== id,
    );

    return { message: 'Village deleted successfully' };
  }
}