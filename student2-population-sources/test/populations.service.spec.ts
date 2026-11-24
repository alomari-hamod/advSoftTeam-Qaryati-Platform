import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, VerificationStatus } from '@prisma/client';
import { PopulationsService } from '../src/populations/populations.service';

const actor = {
  id: '11111111-1111-4111-8111-111111111111',
  role: 'EDITOR' as const,
};

const villageId = '22222222-2222-4222-8222-222222222222';
const sourceId = '33333333-3333-4333-8333-333333333333';
const recordId = '44444444-4444-4444-8444-444444444444';
const otherId = '55555555-5555-4555-8555-555555555555';

function makeRecord(overrides: Record<string, any> = {}) {
  return {
    id: recordId,
    villageId,
    referenceYear: 2017,
    population: 1200,
    sourceId,
    status: VerificationStatus.PENDING,
    notes: null,
    conflictNote: null,
    createdById: actor.id,
    verifiedById: null,
    verifiedAt: null,
    archivedAt: null,
    createdAt: new Date('2026-01-01T10:00:00.000Z'),
    updatedAt: new Date('2026-01-01T10:00:00.000Z'),
    ...overrides,
  };
}

function setup() {
  const village = {
    findUnique: jest.fn().mockResolvedValue({ id: villageId }),
  };

  const source = {
    findUnique: jest.fn().mockResolvedValue({ isActive: true }),
  };

  const populationRecord = {
    count: jest.fn().mockResolvedValue(0),
    findMany: jest.fn().mockResolvedValue([]),
    findFirst: jest.fn().mockResolvedValue(null),
    findUniqueOrThrow: jest.fn(),
    create: jest.fn().mockImplementation(({ data }: any) => makeRecord(data)),
    update: jest.fn().mockImplementation(({ where, data }: any) =>
      makeRecord({ id: where.id, ...data }),
    ),
  };

  const auditLog = {
    create: jest.fn().mockResolvedValue({ id: 'audit-id' }),
  };

  const tx = {
    village,
    source,
    populationRecord,
    auditLog,
  };

  const db = {
    village,
    populationRecord,
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn((operation: any) => {
      // Prisma supports both callback transactions and array transactions.
      if (Array.isArray(operation)) {
        return Promise.all(operation);
      }

      return operation(tx);
    }),
  };

  const service = new PopulationsService(db as any);

  return { service, db, tx, village, source, populationRecord, auditLog };
}

describe('PopulationsService', () => {
  describe('list', () => {
    it('lists active population records with filters and pagination', async () => {
      const { service, db, populationRecord, village } = setup();
      const rows = [makeRecord()];
      populationRecord.count.mockResolvedValue(1);
      populationRecord.findMany.mockResolvedValue(rows);

      const query = {
        page: 2,
        limit: 10,
        year: 2017,
        verifiedOnly: 'true',
        order: 'asc',
      };

      const result = await service.list(villageId, query as any);

      expect(village.findUnique).toHaveBeenCalledWith({
        where: { id: villageId },
        select: { id: true },
      });
      expect(db.$transaction).toHaveBeenCalledTimes(1);
      expect(populationRecord.count).toHaveBeenCalledWith({
        where: {
          villageId,
          archivedAt: null,
          referenceYear: 2017,
          status: VerificationStatus.VERIFIED,
        },
      });
      expect(populationRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            villageId,
            archivedAt: null,
            referenceYear: 2017,
            status: VerificationStatus.VERIFIED,
          },
          orderBy: [
            { referenceYear: 'asc' },
            { createdAt: 'desc' },
          ],
          skip: 10,
          take: 10,
        }),
      );
      expect(result.data).toEqual(rows);
      expect(result.meta).toBeDefined();
    });

    it('does not apply optional filters when they are omitted', async () => {
      const { service, populationRecord } = setup();

      await service.list(villageId, {
        page: 1,
        limit: 20,
      } as any);

      expect(populationRecord.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            villageId,
            archivedAt: null,
          },
        }),
      );
    });

    it('rejects listing records for a missing village', async () => {
      const { service, village, populationRecord } = setup();
      village.findUnique.mockResolvedValue(null);

      await expect(
        service.list(villageId, { page: 1, limit: 10 } as any),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(populationRecord.findMany).not.toHaveBeenCalled();
    });
  });

  describe('get', () => {
    it('returns a non-archived population record', async () => {
      const { service, populationRecord } = setup();
      const existing = makeRecord();
      populationRecord.findFirst.mockResolvedValue(existing);

      await expect(service.get(recordId)).resolves.toEqual(existing);

      expect(populationRecord.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: recordId, archivedAt: null },
        }),
      );
    });

    it('returns 404 when the record does not exist or is archived', async () => {
      const { service } = setup();

      await expect(service.get(recordId)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('summary', () => {
    it('returns population summary values from the aggregate query', async () => {
      const { service, db } = setup();
      db.$queryRaw.mockResolvedValue([
        { totalRecords: 3, firstYear: 2010, lastYear: 2020 },
      ]);

      await expect(service.summary(villageId)).resolves.toEqual({
        villageId,
        totalRecords: 3,
        firstYear: 2010,
        lastYear: 2020,
      });

      expect(db.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('returns zero and null values when the aggregate query is empty', async () => {
      const { service } = setup();

      await expect(service.summary(villageId)).resolves.toEqual({
        villageId,
        totalRecords: 0,
        firstYear: null,
        lastYear: null,
      });
    });

    it('rejects summary requests for a missing village', async () => {
      const { service, village, db } = setup();
      village.findUnique.mockResolvedValue(null);

      await expect(service.summary(villageId)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(db.$queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('creates a pending record, accepts zero population and writes an audit entry', async () => {
      const { service, populationRecord, auditLog } = setup();

      const result = await service.create(
        villageId,
        {
          referenceYear: 2017,
          population: 0,
          sourceId,
        } as any,
        actor as any,
        'req-create',
      );

      expect(result.status).toBe(VerificationStatus.PENDING);
      expect(populationRecord.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            villageId,
            referenceYear: 2017,
            population: 0,
            sourceId,
            status: VerificationStatus.PENDING,
            createdById: actor.id,
          }),
        }),
      );
      expect(auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            entityType: 'PopulationRecord',
            entityId: recordId,
            actorId: actor.id,
            action: 'CREATE',
            requestId: 'req-create',
          }),
        }),
      );
    });

    it('marks a new record as disputed when another figure exists for the same year', async () => {
      const { service, populationRecord, auditLog } = setup();
      populationRecord.findMany.mockResolvedValue([
        makeRecord({
          id: otherId,
          population: 1200,
          status: VerificationStatus.VERIFIED,
          verifiedAt: new Date('2025-01-01T00:00:00.000Z'),
          verifiedById: actor.id,
        }),
      ]);

      const result = await service.create(
        villageId,
        { referenceYear: 2017, population: 1300, sourceId } as any,
        actor as any,
        'req-conflict',
      );

      expect(result.status).toBe(VerificationStatus.DISPUTED);
      expect(populationRecord.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: otherId },
          data: expect.objectContaining({
            status: VerificationStatus.DISPUTED,
            verifiedAt: null,
            verifiedById: null,
          }),
        }),
      );
      expect(auditLog.create).toHaveBeenCalledTimes(2);
    });

    it('rejects a future reference year before starting a transaction', async () => {
      const { service, db } = setup();

      await expect(
        service.create(
          villageId,
          {
            referenceYear: new Date().getUTCFullYear() + 1,
            population: 100,
            sourceId,
          } as any,
          actor as any,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(db.$transaction).not.toHaveBeenCalled();
    });

    it('rejects a missing village', async () => {
      const { service, village, populationRecord } = setup();
      village.findUnique.mockResolvedValue(null);

      await expect(
        service.create(
          villageId,
          { referenceYear: 2017, population: 100, sourceId } as any,
          actor as any,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(populationRecord.create).not.toHaveBeenCalled();
    });

    it('rejects an inactive or missing source', async () => {
      const { service, source, populationRecord } = setup();
      source.findUnique.mockResolvedValue({ isActive: false });

      await expect(
        service.create(
          villageId,
          { referenceYear: 2017, population: 100, sourceId } as any,
          actor as any,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(populationRecord.create).not.toHaveBeenCalled();
    });

    it('rejects request IDs longer than 100 characters', async () => {
      const { service, auditLog } = setup();

      await expect(
        service.create(
          villageId,
          { referenceYear: 2017, population: 100, sourceId } as any,
          actor as any,
          'r'.repeat(101),
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(auditLog.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('updates a record, resets verification and writes an audit entry', async () => {
      const { service, populationRecord, auditLog } = setup();
      populationRecord.findFirst.mockResolvedValue(
        makeRecord({
          status: VerificationStatus.VERIFIED,
          verifiedAt: new Date('2025-01-01T00:00:00.000Z'),
          verifiedById: actor.id,
        }),
      );

      const result = await service.update(
        recordId,
        { population: 1250, notes: 'Updated figure' } as any,
        actor as any,
        'req-update',
      );

      expect(result.status).toBe(VerificationStatus.PENDING);
      expect(populationRecord.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: recordId },
          data: expect.objectContaining({
            population: 1250,
            notes: 'Updated figure',
            status: VerificationStatus.PENDING,
            verifiedAt: null,
            verifiedById: null,
            conflictNote: null,
          }),
        }),
      );
      expect(auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'UPDATE',
            requestId: 'req-update',
          }),
        }),
      );
    });

    it('marks the updated record and competing records as disputed', async () => {
      const { service, populationRecord, auditLog } = setup();
      populationRecord.findFirst.mockResolvedValue(makeRecord());
      populationRecord.findMany.mockResolvedValue([
        makeRecord({
          id: otherId,
          population: 900,
          status: VerificationStatus.VERIFIED,
          verifiedAt: new Date('2025-01-01T00:00:00.000Z'),
          verifiedById: actor.id,
        }),
      ]);

      const result = await service.update(
        recordId,
        { population: 1300 } as any,
        actor as any,
      );

      expect(result.status).toBe(VerificationStatus.DISPUTED);
      expect(populationRecord.update).toHaveBeenCalledTimes(2);
      expect(auditLog.create).toHaveBeenCalledTimes(2);
    });

    it('rejects updates for missing or archived records', async () => {
      const { service, populationRecord } = setup();

      await expect(
        service.update(recordId, { population: 1250 } as any, actor as any),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(populationRecord.update).not.toHaveBeenCalled();
    });

    it('rejects an inactive replacement source', async () => {
      const { service, populationRecord, source } = setup();
      populationRecord.findFirst.mockResolvedValue(makeRecord());
      source.findUnique.mockResolvedValue({ isActive: false });

      await expect(
        service.update(recordId, { sourceId } as any, actor as any),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(populationRecord.update).not.toHaveBeenCalled();
    });

    it('rejects a future reference year', async () => {
      const { service, db } = setup();

      await expect(
        service.update(
          recordId,
          { referenceYear: new Date().getUTCFullYear() + 1 } as any,
          actor as any,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(db.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('verify', () => {
    it('verifies a record and audits the change', async () => {
      const { service, populationRecord, auditLog } = setup();
      populationRecord.findFirst
        .mockResolvedValueOnce(makeRecord())
        .mockResolvedValueOnce(null);

      const result = await service.verify(
        recordId,
        actor as any,
        'req-verify',
      );

      expect(result.status).toBe(VerificationStatus.VERIFIED);
      expect(populationRecord.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: recordId },
          data: expect.objectContaining({
            status: VerificationStatus.VERIFIED,
            verifiedById: actor.id,
            verifiedAt: expect.any(Date),
            conflictNote: null,
          }),
        }),
      );
      expect(auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'VERIFY',
            requestId: 'req-verify',
          }),
        }),
      );
    });

    it('rejects verification when the record is missing or archived', async () => {
      const { service } = setup();

      await expect(
        service.verify(recordId, actor as any),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects verification when the source is inactive', async () => {
      const { service, populationRecord, source } = setup();
      populationRecord.findFirst.mockResolvedValue(makeRecord());
      source.findUnique.mockResolvedValue({ isActive: false });

      await expect(
        service.verify(recordId, actor as any),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects verification while a competing figure exists', async () => {
      const { service, populationRecord } = setup();
      populationRecord.findFirst
        .mockResolvedValueOnce(makeRecord())
        .mockResolvedValueOnce({ id: otherId });

      await expect(
        service.verify(recordId, actor as any),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(populationRecord.update).not.toHaveBeenCalled();
    });

    it('returns an already verified record without another update or audit', async () => {
      const { service, populationRecord, auditLog } = setup();
      const verified = makeRecord({ status: VerificationStatus.VERIFIED });

      populationRecord.findFirst
        .mockResolvedValueOnce(verified)
        .mockResolvedValueOnce(null);
      populationRecord.findUniqueOrThrow.mockResolvedValue(verified);

      await expect(
        service.verify(recordId, actor as any),
      ).resolves.toEqual(verified);

      expect(populationRecord.update).not.toHaveBeenCalled();
      expect(auditLog.create).not.toHaveBeenCalled();
    });
  });

  describe('archive', () => {
    it('archives a record and stores before/after audit snapshots', async () => {
      const { service, populationRecord, auditLog } = setup();
      populationRecord.findFirst.mockResolvedValue(makeRecord());

      await expect(
        service.archive(recordId, actor as any, 'req-archive'),
      ).resolves.toEqual({
        id: recordId,
        archived: true,
      });

      expect(populationRecord.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: recordId },
          data: { archivedAt: expect.any(Date) },
        }),
      );

      const auditData = auditLog.create.mock.calls[0][0].data;
      expect(auditData.action).toBe('ARCHIVE');
      expect(auditData.requestId).toBe('req-archive');
      expect(auditData.before.archivedAt).toBeNull();
      expect(auditData.after.archived).toBe(true);
      expect(typeof auditData.after.archivedAt).toBe('string');
    });

    it('returns 404 when the record is missing or already archived', async () => {
      const { service, populationRecord } = setup();

      await expect(
        service.archive(recordId, actor as any),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(populationRecord.update).not.toHaveBeenCalled();
    });
  });

  describe('serializable transaction retries', () => {
    const serializationError = () =>
      new Prisma.PrismaClientKnownRequestError(
        'Transaction failed due to a write conflict or a deadlock',
        { code: 'P2034', clientVersion: 'test' },
      );

    it('retries P2034 twice and succeeds on the third attempt', async () => {
      const { service, db } = setup();
      const error = serializationError();

      db.$transaction
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockImplementationOnce((operation: any) => operation(
          {
            village: { findUnique: jest.fn().mockResolvedValue({ id: villageId }) },
            source: { findUnique: jest.fn().mockResolvedValue({ isActive: true }) },
            populationRecord: {
              findMany: jest.fn().mockResolvedValue([]),
              create: jest.fn().mockImplementation(({ data }: any) => makeRecord(data)),
              update: jest.fn(),
            },
            auditLog: { create: jest.fn().mockResolvedValue({}) },
          },
        ));

      const result = await service.create(
        villageId,
        { referenceYear: 2017, population: 10, sourceId } as any,
        actor as any,
      );

      expect(result.status).toBe(VerificationStatus.PENDING);
      expect(db.$transaction).toHaveBeenCalledTimes(3);
      expect(db.$transaction).toHaveBeenLastCalledWith(
        expect.any(Function),
        expect.objectContaining({
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5000,
          timeout: 12000,
        }),
      );
    });

    it('does not retry a non-serialization error', async () => {
      const { service, db } = setup();
      const error = new Error('Database unavailable');
      db.$transaction.mockRejectedValueOnce(error);

      await expect(
        service.create(
          villageId,
          { referenceYear: 2017, population: 10, sourceId } as any,
          actor as any,
        ),
      ).rejects.toBe(error);

      expect(db.$transaction).toHaveBeenCalledTimes(1);
    });

    it('stops after three serialization failures', async () => {
      const { service, db } = setup();
      const error = serializationError();
      db.$transaction.mockRejectedValue(error);

      await expect(
        service.create(
          villageId,
          { referenceYear: 2017, population: 10, sourceId } as any,
          actor as any,
        ),
      ).rejects.toBe(error);

      expect(db.$transaction).toHaveBeenCalledTimes(3);
    });
  });
});
