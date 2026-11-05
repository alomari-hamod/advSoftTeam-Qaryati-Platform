
import { Injectable } from '@nestjs/common';

@Injectable()
export class AgricultureService {
  private readonly crops = [
    { id: 1, villageId: 1, name: 'Olives' },
    { id: 2, villageId: 1, name: 'Wheat' },
    { id: 3, villageId: 2, name: 'Grapes' },
  ];

  findByVillage(villageId: number) {
    return this.crops.filter(
      (crop) => crop.villageId === villageId,
    );
  }
}
