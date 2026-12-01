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
  CreateHistoricalEventDto,
  UpdateHistoricalEventDto,
  UpdateHistoricalOverviewDto,
  ListHistoricalEventsQueryDto,
} from './dto/history.dto';

const eventInclude = {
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
export class HistoryService {
  constructor(private readonly db: PrismaService) {}

  async getOverview(villageId: string) {
    const village = await this.db.village.findUnique({
      where: { id: villageId },
      select: {
        id: true,
        nameAr: true,
        nameEn: true,
        historicalOverview: true,
      },
    });

    if (!village) {
      throw new NotFoundException('Village not found');
    }

    return village;
  }

  async updateOverview(
    villageId: string,
    dto: UpdateHistoricalOverviewDto,
    actor: ActorIdentity,
  ) {
    return this.write(async tx => {
      const before = await tx.village.findUnique({
        where: { id: villageId },
        select: {
          id: true,
          historicalOverview: true,
        },
      });

      if (!before) {
        throw new NotFoundException('Village not found');
      }

      const after = await tx.village.update({
        where: { id: villageId },
        data: {
          historicalOverview: dto.historicalOverview,
        },
        select: {
          id: true,
          historicalOverview: true,
        },
      });

      await this.audit(
        tx,
        actor,
        'Village',
        villageId,
        AuditAction.UPDATE,
        before,
        after,
      );

      return after;
    });
  }

  async listEvents(
    villageId: string,
    query: ListHistoricalEventsQueryDto,
  ) {
    await this.requireVillage(this.db, villageId);

    const where: Prisma.HistoricalEventWhereInput = {
      villageId,
      ...(query.year !== undefined
        ? { eventYear: query.year }
        : {}),
    };

    const [total, data] = await this.db.$transaction([
      this.db.historicalEvent.count({ where }),

      this.db.historicalEvent.findMany({
        where,
        include: eventInclude,
        orderBy: [
          {
            eventYear: {
              sort: query.order,
              nulls: 'last',
            },
          },
          { createdAt: 'desc' },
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

  async getEvent(id: string) {
    const event = await this.db.historicalEvent.findUnique({
      where: { id },
      include: eventInclude,
    });

    if (!event) {
      throw new NotFoundException(
        'Historical event not found',
      );
    }

    return event;
  }

  async createEvent(
    villageId: string,
    dto: CreateHistoricalEventDto,
    actor: ActorIdentity,
  ) {
    this.requireValidYear(dto.eventYear);

    return this.write(async tx => {
      await this.requireVillage(tx, villageId);
      await this.requireActiveSource(tx, dto.sourceId);

      const event = await tx.historicalEvent.create({
        data: {
          villageId,
          ...dto,
        },
        include: eventInclude,
      });

      await this.audit(
        tx,
        actor,
        'HistoricalEvent',
        event.id,
        AuditAction.CREATE,
        undefined,
        this.snapshot(event),
      );

      return event;
    });
  }

  async updateEvent(
    id: string,
    dto: UpdateHistoricalEventDto,
    actor: ActorIdentity,
  ) {
    this.requireValidYear(dto.eventYear);

    return this.write(async tx => {
      const before = await tx.historicalEvent.findUnique({
        where: { id },
      });

      if (!before) {
        throw new NotFoundException(
          'Historical event not found',
        );
      }

      await this.requireActiveSource(tx, dto.sourceId);

      const after = await tx.historicalEvent.update({
        where: { id },
        data: dto,
        include: eventInclude,
      });

      await this.audit(
        tx,
        actor,
        'HistoricalEvent',
        id,
        AuditAction.UPDATE,
        this.snapshot(before),
        this.snapshot(after),
      );

      return after;
    });
  }

  async deleteEvent(
    id: string,
    actor: ActorIdentity,
  ) {
    return this.write(async tx => {
      const before = await tx.historicalEvent.findUnique({
        where: { id },
      });

      if (!before) {
        throw new NotFoundException(
          'Historical event not found',
        );
      }

      await tx.historicalEvent.delete({
        where: { id },
      });

      await this.audit(
        tx,
        actor,
        'HistoricalEvent',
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

  private requireValidYear(year?: number | null) {
    if (
      year !== undefined &&
      year !== null &&
      year > new Date().getUTCFullYear()
    ) {
      throw new BadRequestException(
        'Event year cannot be in the future',
      );
    }
  }

  private snapshot(event: {
    id: string;
    villageId: string;
    title: string;
    description: string | null;
    eventYear: number | null;
    sourceId: string | null;
    createdAt: Date;
  }) {
    return {
      id: event.id,
      villageId: event.villageId,
      title: event.title,
      description: event.description,
      eventYear: event.eventYear,
      sourceId: event.sourceId,
      createdAt: event.createdAt.toISOString(),
    };
  }

  private async audit(
    tx: Prisma.TransactionClient,
    actor: ActorIdentity,
    entityType: string,
    entityId: string,
    action: AuditAction,
    before?: Prisma.InputJsonValue,
    after?: Prisma.InputJsonValue,
  ) {
    await tx.auditLog.create({
      data: {
        requestId: currentRequestId(),
        actorId: actor.id,
        entityType,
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
