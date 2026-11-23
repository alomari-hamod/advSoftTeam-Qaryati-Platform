import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateCropDto } from './dto/create-crop.dto';
import { UpdateCropDto } from './dto/update-crop.dto';

@Injectable()
export class AgricultureService {
  private crops = [
    { id: 1, villageId: 1, name: 'Olives' },
    { id: 2, villageId: 1, name: 'Wheat' },
    { id: 3, villageId: 2, name: 'Grapes' },
  ];

  private nextId = 4;

  findByVillage(villageId: number) {
    return this.crops.filter(
      (crop) => crop.villageId === villageId,
    );
  }

  create(createCropDto: CreateCropDto) {
    const crop = {
      id: this.nextId++,
      ...createCropDto,
    };

    this.crops.push(crop);
    return crop;
  }

  update(id: number, updateCropDto: UpdateCropDto) {
    const crop = this.crops.find(
      (crop) => crop.id === id,
    );

    if (!crop) {
      throw new NotFoundException(
        `Crop with ID ${id} not found`,
      );
    }

    Object.assign(crop, updateCropDto);
    return crop;
  }

  remove(id: number) {
    const index = this.crops.findIndex(
      (crop) => crop.id === id,
    );

    if (index === -1) {
      throw new NotFoundException(
        `Crop with ID ${id} not found`,
      );
    }

    const [deletedCrop] = this.crops.splice(index, 1);
    return deletedCrop;
  }
}