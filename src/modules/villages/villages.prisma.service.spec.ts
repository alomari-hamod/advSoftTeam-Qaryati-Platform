
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { VillageNameKind } from '@prisma/client';

import { VillagesPrismaService } from './villages.prisma.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('VillagesPrismaService', () => {
  let service: VillagesPrismaService;

  const villageId = '11111111-1111-4111-8111-111111111111';
  const governorateId = '22222222-2222-4222-8222-222222222222';

  const governorate = {
    id: governorateId,
    nameAr: 'نابلس',
    nameEn: 'Nablus',
    code: 'NBL',
  };

  const record = {
    id: villageId,
    slug: 'village-test',
    nameAr: 'سبسطية',
    nameEn: 'Sebastia',
    nameOrigin: null,
    governorateId,
    governorate,
    aliases: [
      {
        name: 'Sabastiya',
        kind: VillageNameKind.ALTERNATIVE,
      },
      {
        name: 'Samaria',
        kind: VillageNameKind.HISTORICAL,
      },
    ],
  };

  const prismaMock = {
    village: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    governorate: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    villageAlias: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    auditLog: { create: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    // Simulate Prisma transactions
    prismaMock.$transaction.mockImplementation(
      async (callback: (tx: typeof prismaMock) => Promise<unknown>) =>
        callback(prismaMock),
    );

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          VillagesPrismaService,
          {
            provide: PrismaService,
            useValue: prismaMock,
          },
        ],
      }).compile();

    service = module.get<VillagesPrismaService>(
      VillagesPrismaService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should get a village from PostgreSQL', async () => {
    prismaMock.village.findUnique.mockResolvedValue(record);

    const result = await service.findOne(villageId);

    expect(result.id).toBe(villageId);
    expect(result.nameAr).toBe('سبسطية');
    expect(result.governorate).toBe('نابلس');
    expect(result.alternativeNames).toEqual(['Sabastiya']);
    expect(result.historicalNames).toEqual(['Samaria']);

    expect(prismaMock.village.findUnique).toHaveBeenCalledWith({
      where: { id: villageId },
      include: {
        governorate: true,
        aliases: true,
      },
    });
  });

  it('should throw 404 when village does not exist', async () => {
    prismaMock.village.findUnique.mockResolvedValue(null);

    await expect(
      service.findOne(villageId),
    ).rejects.toThrow(NotFoundException);
  });

  it('should create a village', async () => {
    prismaMock.governorate.findFirst.mockResolvedValue(governorate);
    prismaMock.village.findFirst.mockResolvedValue(null);
    prismaMock.village.create.mockResolvedValue(record);

    const result = await service.create({
      nameAr: 'سبسطية',
      nameEn: 'Sebastia',
      governorate: 'نابلس',
      alternativeNames: ['Sabastiya'],
      historicalNames: ['Samaria'],
    });

    expect(result.nameAr).toBe('سبسطية');
    expect(result.governorate).toBe('نابلس');
    expect(prismaMock.village.create).toHaveBeenCalledTimes(1);

    const createArgs =
      prismaMock.village.create.mock.calls[0][0];

    expect(createArgs.data.slug).toBeDefined();
    expect(createArgs.data.governorateId).toBe(governorateId);
    expect(createArgs.data.aliases.create).toHaveLength(2);
  });

  it('should prevent duplicate villages', async () => {
    prismaMock.governorate.findFirst.mockResolvedValue(governorate);
    prismaMock.village.findFirst.mockResolvedValue(record);

    await expect(
      service.create({
        nameAr: 'سبسطية',
        governorate: 'نابلس',
      }),
    ).rejects.toThrow(ConflictException);

    expect(prismaMock.village.create).not.toHaveBeenCalled();
  });

  it('should find villages by name', async () => {
    prismaMock.village.findMany.mockResolvedValue([record]);

    const result = await service.findAll('Sebastia');

    expect(Array.isArray(result)).toBe(true);

    if (Array.isArray(result)) {
      expect(result).toHaveLength(1);
      expect(result[0].nameEn).toBe('Sebastia');
    }

    expect(prismaMock.village.findMany).toHaveBeenCalled();
  });

  it('should paginate villages', async () => {
    prismaMock.village.count.mockResolvedValue(2);
    prismaMock.village.findMany.mockResolvedValue([
      { ...record },
    ]);

    const result = await service.findAll(
      undefined,
      undefined,
      '1',
      '1',
    );

    expect(Array.isArray(result)).toBe(false);

    if (!Array.isArray(result)) {
      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(2);
      expect(result.meta.totalPages).toBe(2);
    }
  });

  it('should reject invalid pagination', async () => {
    await expect(
      service.findAll(
        undefined,
        undefined,
        '0',
        '10',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('should update a village', async () => {
    prismaMock.village.findUnique.mockResolvedValue(record);
    prismaMock.village.findFirst.mockResolvedValue(null);

    prismaMock.village.update.mockResolvedValue({
      ...record,
      nameEn: 'Sebastia Village',
    });

    const result = await service.update(villageId, {
      nameEn: 'Sebastia Village',
    });

    expect(result.nameEn).toBe('Sebastia Village');
    expect(prismaMock.village.update).toHaveBeenCalledTimes(1);
  });

  it('should reject an empty update', async () => {
    await expect(
      service.update(villageId, {}),
    ).rejects.toThrow(BadRequestException);
  });

  it('should delete a village', async () => {
    prismaMock.village.findUnique.mockResolvedValue(record);

    prismaMock.villageAlias.deleteMany.mockResolvedValue({
      count: 2,
    });

    prismaMock.village.delete.mockResolvedValue(record);

    const result = await service.remove(villageId);

    expect(result.message).toBe(
      'Village deleted successfully',
    );

    expect(prismaMock.village.delete).toHaveBeenCalledWith({
      where: { id: villageId },
    });
  });

  it('should reject deleting a missing village', async () => {
    prismaMock.village.findUnique.mockResolvedValue(null);

    await expect(
      service.remove(villageId),
    ).rejects.toThrow(NotFoundException);
  });
});
