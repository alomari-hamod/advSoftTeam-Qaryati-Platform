import { currentRequestId } from '../../common/logging/request-context';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { AuditAction, Prisma, LandmarkType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorIdentity } from '../../common/auth/actor';
import { paginationMeta } from '../../common/pagination.dto';

import {
  CreateLandmarkDto,
  UpdateLandmarkDto,
  ListLandmarksQueryDto,
} from './dto/landmark.dto';

const landmarkInclude = {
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
export class LandmarksService {
  constructor(private readonly db: PrismaService) {}

  async list(
    villageId: string,
    query: ListLandmarksQueryDto,
  ) {
    await this.requireVillage(this.db, villageId);

    const where: Prisma.LandmarkWhereInput = {
      villageId,
      ...(query.type ? { type: query.type } : {}),
    };

    const [total, data] = await this.db.$transaction([
      this.db.landmark.count({ where }),

      this.db.landmark.findMany({
        where,
        include: landmarkInclude,
        orderBy: [
          { type: 'asc' },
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
    const landmark = await this.db.landmark.findUnique({
      where: { id },
      include: landmarkInclude,
    });

    if (!landmark) {
      throw new NotFoundException('Landmark not found');
    }

    return landmark;
  }

  async create(
    villageId: string,
    dto: CreateLandmarkDto,
    actor: ActorIdentity,
  ) {
    this.requireCoordinatePair(
      dto.latitude,
      dto.longitude,
    );

    return this.write(async tx => {
      await this.requireVillage(tx, villageId);
      await this.requireActiveSource(tx, dto.sourceId);

      const landmark = await tx.landmark.create({
        data: {
          villageId,
          ...dto,
        },
        include: landmarkInclude,
      });

      await this.audit(
        tx,
        actor,
        landmark.id,
        AuditAction.CREATE,
        undefined,
        this.snapshot(landmark),
      );

      return landmark;
    });
  }

  async update(
    id: string,
    dto: UpdateLandmarkDto,
    actor: ActorIdentity,
  ) {
    return this.write(async tx => {
      const before = await tx.landmark.findUnique({
        where: { id },
      });

      if (!before) {
        throw new NotFoundException('Landmark not found');
      }

      const latitude =
        dto.latitude !== undefined
          ? dto.latitude
          : before.latitude;

      const longitude =
        dto.longitude !== undefined
          ? dto.longitude
          : before.longitude;

      this.requireCoordinatePair(latitude, longitude);

      await this.requireActiveSource(tx, dto.sourceId);

      const after = await tx.landmark.update({
        where: { id },
        data: dto,
        include: landmarkInclude,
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
      const before = await tx.landmark.findUnique({
        where: { id },
      });

      if (!before) {
        throw new NotFoundException('Landmark not found');
      }

      await tx.landmark.delete({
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

  private requireCoordinatePair(
    latitude?: number | Prisma.Decimal | null,
    longitude?: number | Prisma.Decimal | null,
  ) {
    const hasLatitude =
      latitude !== undefined && latitude !== null;

    const hasLongitude =
      longitude !== undefined && longitude !== null;

    if (hasLatitude !== hasLongitude) {
      throw new BadRequestException(
        'Latitude and longitude must be provided together',
      );
    }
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

  private snapshot(landmark: {
    id: string;
    villageId: string;
    name: string;
    type: LandmarkType;
    description: string | null;
    latitude: Prisma.Decimal | null;
    longitude: Prisma.Decimal | null;
    sourceId: string | null;
    createdAt: Date;
  }) {
    return {
      id: landmark.id,
      villageId: landmark.villageId,
      name: landmark.name,
      type: landmark.type,
      description: landmark.description,
      latitude: landmark.latitude?.toString() ?? null,
      longitude: landmark.longitude?.toString() ?? null,
      sourceId: landmark.sourceId,
      createdAt: landmark.createdAt.toISOString(),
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
        entityType: 'Landmark',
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
            throw new NotFoundException('Record not found');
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
