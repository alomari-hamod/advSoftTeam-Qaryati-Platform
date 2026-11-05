import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { CreateEconomicActivityDto } from './dto/create-economic-activity.dto';
import { UpdateEconomicActivityDto } from './dto/update-economic-activity.dto';

@Injectable()
export class EconomyService {
  private activities = [
    {
      id: 1,
      villageId: 1,
      name: 'Olive Oil Production',
      type: 'industry',
    },
    {
      id: 2,
      villageId: 1,
      name: 'Carpentry',
      type: 'profession',
    },
  ];

  private nextId = 3;

  findByVillage(villageId: number) {
    return this.activities.filter(
      (activity) => activity.villageId === villageId,
    );
  }

  create(dto: CreateEconomicActivityDto) {
    const activity = {
      id: this.nextId++,
      villageId: dto.villageId,
      name: dto.name,
      type: dto.type,
    };

    this.activities.push(activity);
    return activity;
  }

  update(id: number, dto: UpdateEconomicActivityDto) {
    const activity = this.activities.find(
      (item) => item.id === id,
    );

    if (!activity) {
      throw new NotFoundException(
        `Economic activity with ID ${id} not found`,
      );
    }

    Object.assign(activity, dto);
    return activity;
  }

  remove(id: number) {
    const index = this.activities.findIndex(
      (item) => item.id === id,
    );

    if (index === -1) {
      throw new NotFoundException(
        `Economic activity with ID ${id} not found`,
      );
    }

    const [deleted] = this.activities.splice(index, 1);
    return deleted;
  }
}