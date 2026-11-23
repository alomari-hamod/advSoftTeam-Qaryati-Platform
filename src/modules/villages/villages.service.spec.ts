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
it('should search by alternative and historical names', () => {
  service.create({
    nameAr: 'سبسطية',
    nameEn: 'Sebastia',
    governorate: 'Nablus',
    alternativeNames: ['Sabastiya'],
    historicalNames: ['Samaria'],
  });

  expect(service.findAll('Sabastiya')).toHaveLength(1);
  expect(service.findAll('Samaria')).toHaveLength(1);
  expect(service.findAll('Unknown')).toHaveLength(0);
});
it('should filter villages by governorate', () => {
  service.create({
    nameAr: 'سبسطية',
    nameEn: 'Sebastia',
    governorate: 'Nablus',
  });

  service.create({
    nameAr: 'بيت لحم',
    nameEn: 'Bethlehem',
    governorate: 'Bethlehem',
  });

  const results = service.findAll(undefined, 'Nablus');

  expect(results).toHaveLength(1);
  expect(results[0].nameAr).toBe('سبسطية');
});
it('should paginate villages correctly', () => {
  for (let i = 1; i <= 5; i++) {
    service.create({
      nameAr: `قرية ${i}`,
      governorate: 'Nablus',
    });
  }

  const result = service.findAll(
    undefined,
    undefined,
    '2',
    '2',
  );

  expect(result.data).toHaveLength(2);
  expect(result.data[0].nameAr).toBe('قرية 3');
  expect(result.meta.total).toBe(5);
  expect(result.meta.page).toBe(2);
  expect(result.meta.totalPages).toBe(3);
});
it('should sort villages by Arabic name', () => {
  service.create({
    nameAr: 'نابلس',
    governorate: 'Nablus',
  });

  service.create({
    nameAr: 'أريحا',
    governorate: 'Jericho',
  });

  service.create({
    nameAr: 'بيت لحم',
    governorate: 'Bethlehem',
  });

  const result = service.findAll(
    undefined,
    undefined,
    '1',
    '10',
    'asc',
  );

  const names = result.data.map((village) => village.nameAr);

  const expected = [...names].sort((a, b) =>
    a.localeCompare(b, 'ar'),
  );

  expect(names).toEqual(expected);
});
});