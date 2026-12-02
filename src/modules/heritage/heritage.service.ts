import { currentRequestId } from '../../common/logging/request-context';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { AuditAction, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorIdentity } from '../../common/auth/actor';
import { paginationMeta } from '../../common/pagination.dto';

import {
  CreateHeritageItemDto,
  UpdateHeritageItemDto,
  ListHeritageQueryDto,
} from './dto/heritage.dto';

const heritageInclude = {
  source: {
    select: {
      id: true,
      title: true,
      publisher: true,
      type: true,
      url: true,
      isActive: true,
    },
  },
} as const;

@Injectable()
export class HeritageService {
  constructor(private readonly db: PrismaService) {}

  async list(
    villageId: string,
    query: ListHeritageQueryDto,
  ) {
    await this.requireVillage(this.db, villageId);

    const where: Prisma.HeritageItemWhereInput = {
      villageId,
      ...(query.category
        ? {
            category: {
              equals: query.category,
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const [total, data] = await this.db.$transaction([
      this.db.heritageItem.count({ where }),

      this.db.heritageItem.findMany({
        where,
        include: heritageInclude,
        orderBy: [
          { category: 'asc' },
          { name: 'asc' },
          { id: 'asc' },
        ],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      data,
      meta: paginationMeta(
        query.page,
        query.limit,
        total,
      ),
    };
  }

  async get(id: string) {
    const item = await this.db.heritageItem.findUnique({
      where: { id },
      include: heritageInclude,
    });

    if (!item) {
      throw new NotFoundException(
        'Heritage item not found',
      );
    }

    return item;
  }

  async create(
    villageId: string,
    dto: CreateHeritageItemDto,
    actor: ActorIdentity,
  ) {
    return this.write(async tx => {
      await this.requireVillage(tx, villageId);
      await this.requireActiveSource(tx, dto.sourceId);

      const item = await tx.heritageItem.create({
        data: {
          villageId,
          ...dto,
        },
        include: heritageInclude,
      });

      await this.audit(
        tx,
        actor,
        item.id,
        AuditAction.CREATE,
        undefined,
        this.snapshot(item),
      );

      return item;
    });
  }

  async update(
    id: string,
    dto: UpdateHeritageItemDto,
    actor: ActorIdentity,
  ) {
    return this.write(async tx => {
      const before = await tx.heritageItem.findUnique({
        where: { id },
      });

      if (!before) {
        throw new NotFoundException(
          'Heritage item not found',
        );
      }

      await this.requireActiveSource(tx, dto.sourceId);

      const after = await tx.heritageItem.update({
        where: { id },
        data: dto,
        include: heritageInclude,
      });

      await this.audit(
        tx,
        actor,
        id,
        AuditAction.UPDATE,
        this.snapshot(before),
        this.snapshot(after),
      );

      return after;
    });
  }

  async remove(
    id: string,
    actor: ActorIdentity,
  ) {
    return this.write(async tx => {
      const before = await tx.heritageItem.findUnique({
        where: { id },
      });

      if (!before) {
        throw new NotFoundException(
          'Heritage item not found',
        );
      }

      await tx.heritageItem.delete({
        where: { id },
      });

      await this.audit(
        tx,
        actor,
        id,
        AuditAction.ARCHIVE,
        this.snapshot(before),
        { deleted: true },
      );

      return {
        id,
        deleted: true,
      };
    });
  }

  private async requireVillage(
    tx: Prisma.TransactionClient | PrismaService,
    villageId: string,
  ) {
    const village = await tx.village.findUnique({
      where: { id: villageId },
      select: { id: true },
    });

    if (!village) {
      throw new NotFoundException('Village not found');
    }
  }

  private async requireActiveSource(
    tx: Prisma.TransactionClient | PrismaService,
    sourceId?: string | null,
  ) {
    if (sourceId === undefined || sourceId === null) {
      return;
    }

    const source = await tx.source.findUnique({
      where: { id: sourceId },
      select: { isActive: true },
    });

    if (!source?.isActive) {
      throw new BadRequestException(
        'An existing active source is required',
      );
    }
  }

  private snapshot(item: {
    id: string;
    villageId: string;
    category: string;
    name: string;
    description: string | null;
    sourceId: string | null;
    createdAt: Date;
  }) {
    return {
      id: item.id,
      villageId: item.villageId,
      category: item.category,
      name: item.name,
      description: item.description,
      sourceId: item.sourceId,
      createdAt: item.createdAt.toISOString(),
    };
  }

  private async audit(
    tx: Prisma.TransactionClient,
    actor: ActorIdentity,
    entityId: string,
    action: AuditAction,
    before?: Prisma.InputJsonValue,
    after?: Prisma.InputJsonValue,
  ) {
    await tx.auditLog.create({
      data: {
        requestId: currentRequestId(),
        actorId: actor.id,
        entityType: 'HeritageItem',
        entityId,
        action,
        ...(before !== undefined ? { before } : {}),
        ...(after !== undefined ? { after } : {}),
      },
    });
  }

  private async write<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.db.$transaction(work, {
          isolationLevel:
            Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError
        ) {
          if (error.code === 'P2034') {
            if (attempt < 2) {
              continue;
            }

            throw new ConflictException(
              'Concurrent modification; please retry',
            );
          }

          if (error.code === 'P2025') {
            throw new NotFoundException(
              'Record not found',
            );
          }

          if (error.code === 'P2003') {
            throw new ConflictException(
              'Related record is missing or in use',
            );
          }
        }

        throw error;
      }
    }

    throw new ConflictException(
      'Concurrent modification; please retry',
    );
  }
}
