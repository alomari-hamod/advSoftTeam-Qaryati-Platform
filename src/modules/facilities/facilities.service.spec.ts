import { FacilityType } from '@prisma/client';
import { FacilitiesService } from './facilities.service';

const villageId = '550e8400-e29b-41d4-a716-446655440000';
const actor = { id: '550e8400-e29b-41d4-a716-446655440001', role: 'ADMIN' } as any;

describe('FacilitiesService', () => {
  let service: FacilitiesService;
  let tx: any;
  let db: any;

  beforeEach(() => {
    tx = {
      village: { findUnique: jest.fn().mockResolvedValue({ id: villageId }) },
      facility: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn(), delete: jest.fn() },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    db = { ...tx, $transaction: jest.fn(async (callback: (client: any) => Promise<unknown>) => callback(tx)) };
    service = new FacilitiesService(db);
  });

  it('persists facilities using the shared FacilityType enum', async () => {
    tx.facility.create.mockResolvedValue({ id: 'facility-id', villageId, name: 'Village School', type: FacilityType.SCHOOL, description: null, createdAt: new Date('2026-01-01T00:00:00.000Z') });
    const result = await service.create({ villageId, name: 'Village School', type: FacilityType.SCHOOL }, actor);
    expect(tx.facility.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ type: FacilityType.SCHOOL }) }));
    expect(result.type).toBe('school');
    expect(tx.auditLog.create).toHaveBeenCalled();
  });
});
