import { EconomicActivityType } from '@prisma/client';
import { EconomyService } from './economy.service';

const villageId = '550e8400-e29b-41d4-a716-446655440000';
const actor = { id: '550e8400-e29b-41d4-a716-446655440001', role: 'ADMIN' } as any;

describe('EconomyService', () => {
  let service: EconomyService;
  let tx: any;
  let db: any;

  beforeEach(() => {
    tx = {
      village: { findUnique: jest.fn().mockResolvedValue({ id: villageId }) },
      source: { findUnique: jest.fn() },
      economicActivity: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn(), delete: jest.fn() },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    db = { ...tx, $transaction: jest.fn(async (callback: (client: any) => Promise<unknown>) => callback(tx)) };
    service = new EconomyService(db);
  });

  it('persists an economic activity with the migrated type enum', async () => {
    tx.economicActivity.create.mockResolvedValue({ id: 'activity-id', villageId, name: 'Olive Oil Production', type: EconomicActivityType.INDUSTRY, description: null, sourceId: null, source: null });
    const result = await service.create({ villageId, name: 'Olive Oil Production', type: EconomicActivityType.INDUSTRY }, actor);
    expect(tx.economicActivity.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ type: EconomicActivityType.INDUSTRY }) }));
    expect(result.type).toBe('industry');
    expect(tx.auditLog.create).toHaveBeenCalled();
  });
});
