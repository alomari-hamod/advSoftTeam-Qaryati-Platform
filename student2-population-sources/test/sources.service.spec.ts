
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SourceType } from '@prisma/client';
import { SourcesService } from '../src/sources/sources.service';

const actor = {
  id: '11111111-1111-4111-8111-111111111111',
  role: 'EDITOR' as const,
};

const sourceRecord = (overrides: Record<string, any> = {}) => ({
  id: 'source-id',
  title: 'Official Census',
  publisher: 'PCBS',
  type: SourceType.CENSUS,
  referenceCode: 'PCBS-2017',
  url: 'https://example.org',
  publishedYear: 2017,
  citationNote: 'Page 8',
  isActive: true,
  createdById: actor.id,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('SourcesService', () => {
  const tx = {
    source: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    auditLog: {
      create: jest.fn(),
    },
  };

  const db = {
    source: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const service = new SourcesService(db as any);

  beforeEach(() => {
    jest.clearAllMocks();

    tx.source.create.mockResolvedValue(sourceRecord());
    tx.source.findUnique.mockResolvedValue(sourceRecord());
    tx.source.update.mockResolvedValue(sourceRecord());
    tx.auditLog.create.mockResolvedValue({});

    db.source.count.mockResolvedValue(25);
    db.source.findMany.mockResolvedValue([sourceRecord()]);
    db.source.findUnique.mockResolvedValue(sourceRecord());

    db.$transaction.mockImplementation((operation: any) =>
      Array.isArray(operation)
        ? Promise.all(operation)
        : operation(tx),
    );
  });

  describe('list', () => {
    it('lists sources with search, type and pagination', async () => {
      const result = await service.list({
        page: 2,
        limit: 10,
        type: SourceType.CENSUS,
        search: 'PCBS',
      } as any);

      expect(db.source.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          type: SourceType.CENSUS,
          OR: expect.any(Array),
        }),
      });

      expect(db.source.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        }),
      );

      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(25);
      expect(result.meta.totalPages).toBe(3);
    });

    it('lists sources without optional filters', async () => {
      const result = await service.list({
        page: 1,
        limit: 20,
      } as any);

      expect(db.source.count).toHaveBeenCalledWith({
        where: {},
      });

      expect(result.data).toHaveLength(1);
    });
  });

  describe('get', () => {
    it('returns an existing source', async () => {
      const result = await service.get('source-id');

      expect(result.id).toBe('source-id');
      expect(db.source.findUnique).toHaveBeenCalledWith({
        where: { id: 'source-id' },
      });
    });

    it('throws 404 when source does not exist', async () => {
      db.source.findUnique.mockResolvedValue(null);

      await expect(service.get('missing'))
        .rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create', () => {
    it('creates a source and records an audit entry', async () => {
      const dto = {
        title: 'Official Census',
        publisher: 'PCBS',
        type: SourceType.CENSUS,
        publishedYear: 2017,
      };

      const result = await service.create(
        dto,
        actor as any,
        'req-create',
      );

      expect(result.title).toBe(dto.title);

      expect(tx.source.create).toHaveBeenCalledWith({
        data: {
          ...dto,
          createdById: actor.id,
        },
      });

      expect(tx.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          entityType: 'Source',
          entityId: 'source-id',
          actorId: actor.id,
          action: 'CREATE',
          requestId: 'req-create',
          after: expect.objectContaining({
            title: dto.title,
            publisher: dto.publisher,
          }),
        }),
      });
    });

    it('rejects future publication years', async () => {
      await expect(
        service.create(
          {
            title: 'Future',
            publisher: 'PCBS',
            type: SourceType.OTHER,
            publishedYear: new Date().getUTCFullYear() + 1,
          },
          actor as any,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(db.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('updates a source and records before/after snapshots', async () => {
      const before = sourceRecord();
      const after = sourceRecord({
        title: 'Updated Census',
      });

      tx.source.findUnique.mockResolvedValue(before);
      tx.source.update.mockResolvedValue(after);

      const result = await service.update(
        'source-id',
        { title: 'Updated Census' },
        actor as any,
        'req-update',
      );

      expect(result.title).toBe('Updated Census');

      expect(tx.source.update).toHaveBeenCalledWith({
        where: { id: 'source-id' },
        data: { title: 'Updated Census' },
      });

      expect(tx.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          entityType: 'Source',
          entityId: 'source-id',
          actorId: actor.id,
          action: 'UPDATE',
          requestId: 'req-update',
          before: expect.objectContaining({
            title: 'Official Census',
          }),
          after: expect.objectContaining({
            title: 'Updated Census',
          }),
        }),
      });
    });

    it('throws 404 when updating a missing source', async () => {
      tx.source.findUnique.mockResolvedValue(null);

      await expect(
        service.update(
          'missing',
          { title: 'Updated' },
          actor as any,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(tx.source.update).not.toHaveBeenCalled();
      expect(tx.auditLog.create).not.toHaveBeenCalled();
    });

    it('rejects future publication years during update', async () => {
      await expect(
        service.update(
          'source-id',
          {
            publishedYear: new Date().getUTCFullYear() + 1,
          },
          actor as any,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(db.$transaction).not.toHaveBeenCalled();
    });
  });
});
