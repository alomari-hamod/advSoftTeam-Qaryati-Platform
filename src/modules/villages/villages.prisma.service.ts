
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';
import {
  AuditAction,
  Prisma,
  VillageNameKind,
} from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { CreateVillageDto } from './dto/create-village.dto';
import { UpdateVillageDto } from './dto/update-village.dto';

import type { Village } from './villages.service';
import { writeAudit } from '../audit/audit-write';

const villageListSelect = {
  id: true,
  nameAr: true,
  nameEn: true,
  nameOrigin: true,
  governorate: { select: { nameAr: true } },
  aliases: { select: { name: true, kind: true } },
} satisfies Prisma.VillageSelect;

type VillageWithRelations = Prisma.VillageGetPayload<{
  select: typeof villageListSelect;
}>;

type PaginatedVillages = {
  data: Village[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

@Injectable()
export class VillagesPrismaService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // Convert database record to existing API format
  private toVillage(record: VillageWithRelations) {
    return {
      id: record.id,
      nameAr: record.nameAr,
      ...(record.nameEn !== null && {
        nameEn: record.nameEn,
      }),
      governorate: record.governorate.nameAr,

      alternativeNames: record.aliases
        .filter(
          (alias) =>
            alias.kind === VillageNameKind.ALTERNATIVE,
        )
        .map((alias) => alias.name),

      historicalNames: record.aliases
        .filter(
          (alias) =>
            alias.kind === VillageNameKind.HISTORICAL,
        )
        .map((alias) => alias.name),

      ...(record.nameOrigin !== null && {
        nameOrigin: record.nameOrigin,
      }),
    };
  }

  // Prepare unique, non-empty aliases
  private prepareAliases(names: string[], kind: VillageNameKind) {
    return [...new Set(
      names.map((name) => name.trim()).filter(Boolean),
    )].map((name) => ({ name, kind }));
  }

  // Find or create a governorate
  private async resolveGovernorate(
    tx: Prisma.TransactionClient,
    name: string,
  ) {
    const nameAr = name.trim();

    let governorate = await tx.governorate.findFirst({
      where: {
        nameAr: {
          equals: nameAr,
          mode: 'insensitive',
        },
      },
    });

    if (!governorate) {
      governorate = await tx.governorate.create({
        data: {
          nameAr,
          code: `gov-${randomUUID().replace(/-/g, '').slice(0, 20)}`,
        },
      });
    }

    return governorate;
  }

  // Get a village by ID
  async findOne(id: string): Promise<Village> {
    const record = await this.prisma.village.findUnique({
      where: { id },
      include: {
        governorate: true,
        aliases: true,
      },
    });

    if (!record) {
      throw new NotFoundException('Village not found');
    }

    return this.toVillage(record);
  }

  // Create a village
  async create(dto: CreateVillageDto, actorId?: string): Promise<Village> {
    return this.prisma.$transaction(async (tx) => {
      const governorate = await this.resolveGovernorate(
        tx,
        dto.governorate,
      );

      const duplicate = await tx.village.findFirst({
        where: {
          nameAr: {
            equals: dto.nameAr.trim(),
            mode: 'insensitive',
          },
          governorateId: governorate.id,
        },
      });

      if (duplicate) {
        throw new ConflictException(
          'Village already exists in this governorate',
        );
      }

      const aliases = [
        ...this.prepareAliases(
          dto.alternativeNames ?? [],
          VillageNameKind.ALTERNATIVE,
        ),
        ...this.prepareAliases(
          dto.historicalNames ?? [],
          VillageNameKind.HISTORICAL,
        ),
      ];

      const record = await tx.village.create({
        data: {
          slug: `village-${randomUUID()}`,
          nameAr: dto.nameAr.trim(),
          nameEn: dto.nameEn?.trim(),
          nameOrigin: dto.nameOrigin,
          governorateId: governorate.id,
          aliases: {
            create: aliases,
          },
        },
        include: {
          governorate: true,
          aliases: true,
        },
      });

      const after = this.toVillage(record);
      await writeAudit(tx, 'Village', record.id, AuditAction.CREATE, actorId, undefined, after);
      return after;
    });
  }

  // Search, filter, sort, and paginate villages
  async findAll(
    search?: string,
    governorate?: string,
    page?: string,
    limit?: string,
    sort?: string,
  ): Promise<Village[] | PaginatedVillages> {
    const where: Prisma.VillageWhereInput = {};

    if (search?.trim()) {
      const keyword = search.trim();

      where.OR = [
        {
          nameAr: {
            contains: keyword,
            mode: 'insensitive',
          },
        },
        {
          nameEn: {
            contains: keyword,
            mode: 'insensitive',
          },
        },
        {
          aliases: {
            some: {
              kind: {
                in: [
                  VillageNameKind.ALTERNATIVE,
                  VillageNameKind.HISTORICAL,
                ],
              },
              name: {
                contains: keyword,
                mode: 'insensitive',
              },
            },
          },
        },
      ];
    }

    if (governorate?.trim()) {
      where.governorate = {
        is: {
          nameAr: {
            equals: governorate.trim(),
            mode: 'insensitive',
          },
        },
      };
    }

    if (sort !== undefined && sort !== 'asc' && sort !== 'desc') {
      throw new BadRequestException(
        'sort must be asc or desc',
      );
    }

    const pageNumber =
      page === undefined ? 1 : Number(page);

    const limitNumber =
      limit === undefined ? 10 : Number(limit);

    if (
      (page !== undefined || limit !== undefined) &&
      (
        !Number.isSafeInteger(pageNumber) ||
        pageNumber < 1 ||
        !Number.isSafeInteger(limitNumber) ||
        limitNumber < 1 ||
        limitNumber > 100
      )
    ) {
      throw new BadRequestException(
        'page must be a positive integer and limit must be between 1 and 100',
      );
    }

    const orderBy: Prisma.VillageOrderByWithRelationInput = sort
      ? { nameAr: sort }
      : { createdAt: 'asc' };

    if (page === undefined && limit === undefined) {
      const records = await this.prisma.village.findMany({
        where,
        select: villageListSelect,
        orderBy,
      });
      return records.map((record) => this.toVillage(record));
    }

    const [total, records] = await Promise.all([
      this.prisma.village.count({ where }),
      this.prisma.village.findMany({
        where,
        select: villageListSelect,
        orderBy,
        skip: (pageNumber - 1) * limitNumber,
        take: limitNumber,
      }),
    ]);

    return {
      data: records.map((record) => this.toVillage(record)),
      meta: {
        total,
        page: pageNumber,
        limit: limitNumber,
        totalPages: Math.ceil(total / limitNumber),
      },
    };
  }

  // Update a village
  async update(
    id: string,
    dto: UpdateVillageDto,
    actorId?: string,
  ): Promise<Village> {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('No fields provided');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockVillage(tx, id);

      const governorate = dto.governorate !== undefined
        ? await this.resolveGovernorate(tx, dto.governorate)
        : null;

      const governorateId =
        governorate?.id ?? existing.governorateId;

      const nameAr =
        dto.nameAr?.trim() ?? existing.nameAr;

      const duplicate = await tx.village.findFirst({
        where: {
          id: { not: id },
          nameAr: {
            equals: nameAr,
            mode: 'insensitive',
          },
          governorateId,
        },
      });

      if (duplicate) {
        throw new ConflictException(
          'Village already exists in this governorate',
        );
      }

      if (dto.alternativeNames !== undefined) {
        await tx.villageAlias.deleteMany({
          where: {
            villageId: id,
            kind: VillageNameKind.ALTERNATIVE,
          },
        });

        await tx.villageAlias.createMany({
          data: this.prepareAliases(
            dto.alternativeNames,
            VillageNameKind.ALTERNATIVE,
          ).map((alias) => ({
            ...alias,
            villageId: id,
          })),
        });
      }

      if (dto.historicalNames !== undefined) {
        await tx.villageAlias.deleteMany({
          where: {
            villageId: id,
            kind: VillageNameKind.HISTORICAL,
          },
        });

        await tx.villageAlias.createMany({
          data: this.prepareAliases(
            dto.historicalNames,
            VillageNameKind.HISTORICAL,
          ).map((alias) => ({
            ...alias,
            villageId: id,
          })),
        });
      }

      const record = await tx.village.update({
        where: { id },
        data: {
          nameAr,
          governorateId,
          ...(dto.nameEn !== undefined && {
            nameEn: dto.nameEn.trim(),
          }),
          ...(dto.nameOrigin !== undefined && {
            nameOrigin: dto.nameOrigin,
          }),
        },
        include: {
          governorate: true,
          aliases: true,
        },
      });

      const after = this.toVillage(record);
      await writeAudit(tx, 'Village', id, AuditAction.UPDATE, actorId, this.toVillage(existing), after);
      return after;
    });
  }

  // Delete a village
  async remove(id: string, actorId?: string): Promise<{ message: string }> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const existing = await this.lockVillage(tx, id);

        await tx.villageAlias.deleteMany({
          where: { villageId: id },
        });

        await tx.village.delete({
          where: { id },
        });
        await writeAudit(tx, 'Village', id, AuditAction.DELETE, actorId, this.toVillage(existing));
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'Village has related records and cannot be deleted',
        );
      }

      throw error;
    }

    return {
      message: 'Village deleted successfully',
    };
  }

  private async lockVillage(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM "Village" WHERE id = ${id}::uuid FOR NO KEY UPDATE`;
    const existing = await tx.village.findUnique({
      where: { id },
      include: { governorate: true, aliases: true },
    });
    if (!existing) throw new NotFoundException('Village not found');
    return existing;
  }
}
