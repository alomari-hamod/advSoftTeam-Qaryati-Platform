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
});
