import {
  Injectable,
  NotFoundException,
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
}

@Injectable()
export class VillagesService {
  private villages: Village[] = [];

  // Create a new village
  create(dto: CreateVillageDto): Village {
    const village: Village = {
      id: randomUUID(),
      ...dto,
    };

    this.villages.push(village);

    return village;
  }

  // Get all villages or search by name
  findAll(search?: string): Village[] {
    if (!search) {
      return this.villages;
    }

    const keyword = search.trim().toLowerCase();

    return this.villages.filter((village) =>
      village.nameAr.toLowerCase().includes(keyword) ||
      (village.nameEn?.toLowerCase().includes(keyword) ?? false),
    );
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