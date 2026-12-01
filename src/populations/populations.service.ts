
import { currentRequestId } from '../common/logging/request-context';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  AuditAction,
  Prisma,
  UserRole,
  VerificationStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { ActorIdentity } from '../common/auth/actor';
import { paginationMeta } from '../common/pagination.dto';

import {
  CreatePopulationDto,
  ListPopulationsQueryDto,
  UpdatePopulationDto,
} from './dto/population.dto';

const recordInclude = {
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

type Transaction = Prisma.TransactionClient;

@Injectable()
export class PopulationsService {
  constructor(private readonly db: PrismaService) {}

  // =========================
  // LIST POPULATION RECORDS
  // =========================

  async list(villageId: string, query: ListPopulationsQueryDto) {
    await this.requireVillage(this.db, villageId);

    const where: Prisma.PopulationRecordWhereInput = {
      villageId,
      archivedAt: null,

      ...(query.year !== undefined
        ? { referenceYear: query.year }
        : {}),

      ...(query.verifiedOnly === 'true'
        ? { status: VerificationStatus.VERIFIED }
        : {}),
    };

    const [total, data] = await this.db.$transaction([
      this.db.populationRecord.count({ where }),

      this.db.populationRecord.findMany({
        where,
        include: recordInclude,
        orderBy: [
          { referenceYear: query.order ?? 'desc' },
          { createdAt: 'desc' },
        ],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      data,
      meta: paginationMeta(query.page, query.limit, total),
    };
  }

  // =========================
  // GET POPULATION RECORD
  // =========================

  async get(id: string) {
    const record = await this.db.populationRecord.findFirst({
      where: {
        id,
        archivedAt: null,
      },
      include: recordInclude,
    });

    if (!record) {
      throw new NotFoundException('Population record not found');
    }

    return record;
  }

  // =========================
  // POPULATION SUMMARY
  // =========================

  /** Parametrized native SQL required by project spec. */
  async summary(villageId: string) {
    await this.requireVillage(this.db, villageId);

    const rows = await this.db.$queryRaw<
      Array<{
        totalRecords: number;
        firstYear: number | null;
        lastYear: number | null;
      }>
    >`
      SELECT
        COUNT(*)::integer AS "totalRecords",
        MIN("referenceYear") AS "firstYear",
        MAX("referenceYear") AS "lastYear"
      FROM "PopulationRecord"
      WHERE "villageId" = ${villageId}::uuid
        AND "archivedAt" IS NULL
    `;

    return {
      villageId,
      ...(rows[0] ?? {
        totalRecords: 0,
        firstYear: null,
        lastYear: null,
      }),
    };
  }

  // =========================
  // CREATE POPULATION RECORD
  // =========================

  async create(
    villageId: string,
    dto: CreatePopulationDto,
    actor: ActorIdentity,
    requestId?: string,
  ) {
    this.requireValidYear(dto.referenceYear);

    return this.serializable(async tx => {
      await this.requireVillage(tx, villageId);
      await this.requireActiveSource(tx, dto.sourceId);

      const siblings = await tx.populationRecord.findMany({
        where: {
          villageId,
          referenceYear: dto.referenceYear,
          archivedAt: null,
        },
      });

      const conflicting = siblings.filter(
        record => record.population !== dto.population,
      );

      const status = conflicting.length
        ? VerificationStatus.DISPUTED
        : VerificationStatus.PENDING;

      const record = await tx.populationRecord.create({
        data: {
          villageId,
          ...dto,
          status,
          createdById: actor.id,

          ...(conflicting.length
            ? {
                conflictNote:
                  'Conflicting figures for the same village and reference year; requires review.',
              }
            : {}),
        },
        include: recordInclude,
      });

      await this.disputeOthers(
        tx,
        conflicting,
        actor,
        requestId,
      );

      await this.audit(
        tx,
        actor,
        record.id,
        'CREATE',
        undefined,
        this.snapshot(record),
        requestId,
      );

      return record;
    });
  }

  // =========================
  // UPDATE POPULATION RECORD
  // =========================

  async update(
    id: string,
    dto: UpdatePopulationDto,
    actor: ActorIdentity,
    requestId?: string,
  ) {
    if (dto.referenceYear !== undefined) {
      this.requireValidYear(dto.referenceYear);
    }

    return this.serializable(async tx => {
      const before = await tx.populationRecord.findFirst({
        where: {
          id,
          archivedAt: null,
        },
      });

      if (!before) {
        throw new NotFoundException('Population record not found');
      }

      if (dto.sourceId) {
        await this.requireActiveSource(tx, dto.sourceId);
      }

      const referenceYear =
        dto.referenceYear ?? before.referenceYear;

      const population =
        dto.population ?? before.population;

      const siblings = await tx.populationRecord.findMany({
        where: {
          villageId: before.villageId,
          referenceYear,
          archivedAt: null,
          id: { not: id },
        },
      });

      const conflicting = siblings.filter(
        record => record.population !== population,
      );

      const after = await tx.populationRecord.update({
        where: { id },

        data: {
          ...dto,

          status: conflicting.length
            ? VerificationStatus.DISPUTED
            : VerificationStatus.PENDING,

          verifiedAt: null,
          verifiedById: null,

          conflictNote: conflicting.length
            ? 'Conflicting figures for the same village and reference year; requires review.'
            : null,
        },

        include: recordInclude,
      });

      await this.disputeOthers(
        tx,
        conflicting,
        actor,
        requestId,
      );

      await this.audit(
        tx,
        actor,
        id,
        'UPDATE',
        this.snapshot(before),
        this.snapshot(after),
        requestId,
      );

      return after;
    });
  }

  // =========================
  // VERIFY POPULATION RECORD
  // =========================

  async verify(
    id: string,
    actor: ActorIdentity,
    requestId?: string,
  ) {
    return this.serializable(async tx => {
      const before = await tx.populationRecord.findFirst({
        where: {
          id,
          archivedAt: null,
        },
      });

      if (!before) {
        throw new NotFoundException('Population record not found');
      }

      await this.requireActiveSource(tx, before.sourceId);

      const conflict = await tx.populationRecord.findFirst({
        where: {
          villageId: before.villageId,
          referenceYear: before.referenceYear,
          archivedAt: null,
          population: { not: before.population },
          id: { not: id },
        },
      });

      if (conflict) {
        throw new ConflictException(
          'Resolve competing figures for this village/year before verification',
        );
      }

      if (before.status === VerificationStatus.VERIFIED) {
        return tx.populationRecord.findUniqueOrThrow({
          where: { id },
          include: recordInclude,
        });
      }

      const after = await tx.populationRecord.update({
        where: { id },

        data: {
          status: VerificationStatus.VERIFIED,
          conflictNote: null,
          verifiedAt: new Date(),
          verifiedById: actor.id,
        },

        include: recordInclude,
      });

      await this.audit(
        tx,
        actor,
        id,
        'VERIFY',
        this.snapshot(before),
        this.snapshot(after),
        requestId,
      );

      return after;
    });
  }

  // =========================
  // ARCHIVE POPULATION RECORD
  // =========================

  async archive(
    id: string,
    actor: ActorIdentity,
    requestId?: string,
  ) {
    return this.serializable(async tx => {
      const before = await tx.populationRecord.findFirst({
        where: {
          id,
          archivedAt: null,
        },
      });

      if (!before) {
        throw new NotFoundException(
          'Population record not found',
        );
      }

      // Generate one timestamp for both database and audit log.
      const archivedAt = new Date();

      await tx.populationRecord.update({
        where: { id },

        data: {
          archivedAt,
        },
      });

      // Record the complete archive state.
      await this.audit(
        tx,
        actor,
        id,
        'ARCHIVE',

        {
          ...this.snapshot(before),
          archivedAt: null,
        },

        {
          ...this.snapshot(before),
          archived: true,
          archivedAt: archivedAt.toISOString(),
        },

        requestId,
      );

      return {
        id,
        archived: true,
      };
    });
  }

  // =========================
  // HANDLE CONFLICTING RECORDS
  // =========================

  private async disputeOthers(
    tx: Transaction,

    conflicting: Array<{
      id: string;
      status: VerificationStatus;
      population: number;
      verifiedAt: Date | null;
      verifiedById: string | null;
    }>,

    actor: ActorIdentity,
    requestId?: string,
  ) {
    for (const prior of conflicting) {
      await tx.populationRecord.update({
        where: { id: prior.id },

        data: {
          status: VerificationStatus.DISPUTED,

          conflictNote:
            'Another source reports a different population for the same year.',

          verifiedAt: null,
          verifiedById: null,
        },
      });

      await this.audit(
        tx,
        actor,
        prior.id,
        'CONFLICT',

        {
          status: prior.status,
          population: prior.population,
          verifiedAt:
            prior.verifiedAt?.toISOString() ?? null,
        },

        {
          status: VerificationStatus.DISPUTED,
          population: prior.population,
        },

        requestId,
      );
    }
  }

  // =========================
  // AUDIT LOG
  // =========================

  private async audit(
    tx: Transaction,
    actor: ActorIdentity,
    entityId: string,
    action: AuditAction,
    before?: Prisma.InputJsonValue,
    after?: Prisma.InputJsonValue,
    requestId?: string,
  ) {
    const normalizedRequestId =
      requestId?.trim() || null;

    if (
      normalizedRequestId &&
      normalizedRequestId.length > 100
    ) {
      throw new BadRequestException(
        'Request ID cannot exceed 100 characters',
      );
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        entityType: 'PopulationRecord',
        entityId,
        action,

        requestId: currentRequestId() ?? normalizedRequestId,

        ...(before !== undefined ? { before } : {}),
        ...(after !== undefined ? { after } : {}),
      },
    });
  }

  // =========================
  // SNAPSHOT
  // =========================

  private snapshot(record: {
    referenceYear: number;
    population: number;
    sourceId: string;
    status: VerificationStatus;
    notes?: string | null;
    conflictNote?: string | null;
  }) {
    return {
      referenceYear: record.referenceYear,
      population: record.population,
      sourceId: record.sourceId,
      status: record.status,
      notes: record.notes ?? null,
      conflictNote: record.conflictNote ?? null,
    };
  }

  // =========================
  // VALIDATE VILLAGE
  // =========================

  private async requireVillage(
    tx: Transaction | PrismaService,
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

  // =========================
  // VALIDATE SOURCE
  // =========================

  private async requireActiveSource(
    tx: Transaction | PrismaService,
    sourceId: string,
  ) {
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

  // =========================
  // VALIDATE REFERENCE YEAR
  // =========================

  private requireValidYear(year: number) {
    if (year > new Date().getUTCFullYear()) {
      throw new BadRequestException(
        'Reference year cannot be in the future',
      );
    }
  }

  // =========================
  // SERIALIZABLE TRANSACTION
  // =========================

  private async serializable<T>(
    work: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.db.$transaction(
          work,
          {
            isolationLevel:
              Prisma.TransactionIsolationLevel.Serializable,

            maxWait: 5000,
            timeout: 12000,
          },
        );
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034' &&
          attempt < 2
        ) {
          continue;
        }

        throw error;
      }
    }

    throw new ConflictException(
      'Concurrent modification; please retry',
    );
  }
}
