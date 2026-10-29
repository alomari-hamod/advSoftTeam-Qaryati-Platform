import { Test, TestingModule } from '@nestjs/testing';
import { VillagesService } from './villages.service';
import { NotFoundException } from '@nestjs/common';

describe('VillagesService', () => {
  let service: VillagesService;

  beforeEach(async () => {
    const module: TestingModule =
      await Test.createTestingModule({
        providers: [VillagesService],
      }).compile();

    service = module.get<VillagesService>(VillagesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a village', () => {
    const village = service.create({
      nameAr: 'سبسطية',
      nameEn: 'Sebastia',
      governorate: 'نابلس',
    });

    expect(village.id).toBeDefined();
    expect(village.nameAr).toBe('سبسطية');
    expect(village.governorate).toBe('نابلس');
  });

  it('should return all villages', () => {
    service.create({
      nameAr: 'سبسطية',
      governorate: 'نابلس',
    });

    const villages = service.findAll();

    expect(villages).toHaveLength(1);
  });

  it('should search villages by name', () => {
    service.create({
      nameAr: 'سبسطية',
      nameEn: 'Sebastia',
      governorate: 'نابلس',
    });

    const result = service.findAll('Sebastia');

    expect(result).toHaveLength(1);
    expect(result[0].nameAr).toBe('سبسطية');
  });

  it('should update a village', () => {
    const village = service.create({
      nameAr: 'سبسطية',
      governorate: 'نابلس',
    });

    const updated = service.update(village.id, {
      nameEn: 'Sebastia Village',
    });

    expect(updated.nameEn).toBe('Sebastia Village');
    expect(updated.id).toBe(village.id);
  });

  it('should delete a village', () => {
    const village = service.create({
      nameAr: 'سبسطية',
      governorate: 'نابلس',
    });

    service.remove(village.id);

    expect(service.findAll()).toHaveLength(0);
    expect(() => service.findOne(village.id))
      .toThrow(NotFoundException);
  });
});