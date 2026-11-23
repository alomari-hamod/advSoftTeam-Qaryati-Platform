
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateFacilityDto } from './dto/create-facility.dto';
import { UpdateFacilityDto } from './dto/update-facility.dto';

@Injectable()
export class FacilitiesService {
  private facilities = [
    {
      id: 1,
      villageId: 1,
      name: 'Village Primary School',
      type: 'school',
    },
    {
      id: 2,
      villageId: 1,
      name: 'Village Health Clinic',
      type: 'clinic',
    },
  ];

  private nextId = 3;

  findByVillage(villageId: number) {
    return this.facilities.filter(
      (facility) => facility.villageId === villageId,
    );
  }

  create(data: CreateFacilityDto) {
    const facility = {
      id: this.nextId++,
      ...data,
    };

    this.facilities.push(facility);
    return facility;
  }

  update(id: number, data: UpdateFacilityDto) {
    const facility = this.facilities.find(
      (item) => item.id === id,
    );

    if (!facility) {
      throw new NotFoundException(
        `Facility with ID ${id} not found`,
      );
    }

    Object.assign(facility, data);
    return facility;
  }

  remove(id: number) {
    const index = this.facilities.findIndex(
      (item) => item.id === id,
    );

    if (index === -1) {
      throw new NotFoundException(
        `Facility with ID ${id} not found`,
      );
    }

    const [deleted] = this.facilities.splice(index, 1);
    return deleted;
  }
}
