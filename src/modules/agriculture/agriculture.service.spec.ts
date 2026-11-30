import { AgricultureService } from './agriculture.service';

const villageId = '550e8400-e29b-41d4-a716-446655440000';
const actor = { id: '550e8400-e29b-41d4-a716-446655440001', role: 'ADMIN' } as any;

describe('AgricultureService', () => {
  let service: AgricultureService;
  let tx: any;
  let db: any;

  beforeEach(() => {
    tx = {
      village: { findUnique: jest.fn().mockResolvedValue({ id: villageId }) },
      source: { findUnique: jest.fn() },
      agricultureItem: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn(), delete: jest.fn() },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    db = { ...tx, $transaction: jest.fn(async (callback: (client: any) => Promise<unknown>) => callback(tx)) };
    service = new AgricultureService(db);
  });

  it('creates a crop using UUID village IDs and the Prisma AgricultureItem model', async () => {
    tx.agricultureItem.create.mockResolvedValue({ id: 'crop-id', villageId, cropName: 'Olives', description: null, sourceId: null, source: null });
    const result = await service.create({ villageId, name: 'Olives' }, actor);
    expect(tx.agricultureItem.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ villageId, cropName: 'Olives' }) }));
    expect(result.name).toBe('Olives');
    expect(tx.auditLog.create).toHaveBeenCalled();
  });

  it('returns crops for an existing village', async () => {
    tx.agricultureItem.findMany.mockResolvedValue([]);
    await expect(service.findByVillage(villageId)).resolves.toEqual([]);
  });

  // Additional domain service tests

  it('rejects crops for a missing village', async () => {
    tx.village.findUnique.mockResolvedValue(null);
    await expect(service.create({ villageId, name: 'Olives' }, actor))
      .rejects.toThrow('Village not found');
    expect(tx.agricultureItem.create).not.toHaveBeenCalled();
  });

  it('rejects an inactive source', async () => {
    tx.source.findUnique.mockResolvedValue({ isActive: false });
    await expect(service.create({
      villageId, name: 'Olives', sourceId: villageId
    }, actor)).rejects.toThrow('An existing active source is required');
    expect(tx.agricultureItem.create).not.toHaveBeenCalled();
  });

  it('updates a crop and records an audit log', async () => {
    const crop = { id: 'crop-id', villageId, cropName: 'Olives',
      description: null, sourceId: null, source: null };
    tx.agricultureItem.findUnique.mockResolvedValue(crop);
    tx.agricultureItem.update.mockResolvedValue({
      ...crop, cropName: 'Wheat'
    });
    const result = await service.update('crop-id', { name: 'Wheat' }, actor);
    expect(result.name).toBe('Wheat');
    expect(tx.auditLog.create).toHaveBeenCalled();
  });

  it('deletes a crop and records an audit log', async () => {
    tx.agricultureItem.findUnique.mockResolvedValue({
      id: 'crop-id', villageId, cropName: 'Olives',
      description: null, sourceId: null
    });
    await expect(service.remove('crop-id', actor))
      .resolves.toEqual({ id: 'crop-id', deleted: true });
    expect(tx.agricultureItem.delete).toHaveBeenCalledWith({
      where: { id: 'crop-id' }
    });
    expect(tx.auditLog.create).toHaveBeenCalled();
  });
});
