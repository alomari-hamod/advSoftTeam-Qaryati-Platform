import { BadRequestException, ConflictException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { Prisma } from '@prisma/client';
import { of, throwError } from 'rxjs';
import { GeographyService } from './geography.service';

const villageId = '550e8400-e29b-41d4-a716-446655440000';

describe('GeographyService', () => {
  let service: GeographyService;
  let tx: any;
  let db: any;
  let http: { get: jest.Mock };
  const actor = { id: '550e8400-e29b-41d4-a716-446655440001', role: 'ADMIN' } as any;

  beforeEach(() => {
    tx = {
      village: { findUnique: jest.fn(), update: jest.fn() },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    db = {
      village: tx.village,
      $transaction: jest.fn(async (callback: (client: any) => Promise<unknown>) => callback(tx)),
    };
    http = { get: jest.fn() };
    service = new GeographyService(db, http as unknown as HttpService);
  });

  it('persists geography on the existing village row and audits the change', async () => {
    tx.village.findUnique.mockResolvedValue({ id: villageId, latitude: null, longitude: null, elevationMeters: null, landAreaKm2: null });
    tx.village.update.mockResolvedValue({
      id: villageId,
      latitude: new Prisma.Decimal('32.200713'),
      longitude: new Prisma.Decimal('35.035446'),
      elevationMeters: 520,
      landAreaKm2: new Prisma.Decimal('12.450'),
    });

    const result = await service.create({ villageId, latitude: 32.200713, longitude: 35.035446, elevation: 520, areaKm2: 12.45 }, actor);

    expect(result).toEqual({ villageId, latitude: 32.200713, longitude: 35.035446, elevation: 520, areaKm2: 12.45 });
    expect(tx.village.update).toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalled();
  });

  it('rejects a second geography record', async () => {
    tx.village.findUnique.mockResolvedValue({ id: villageId, latitude: new Prisma.Decimal('32'), longitude: new Prisma.Decimal('35'), elevationMeters: null, landAreaKm2: null });
    await expect(service.create({ villageId, latitude: 32, longitude: 35 }, actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns 404 when a village has no saved coordinates', async () => {
    tx.village.findUnique.mockResolvedValue({ id: villageId, latitude: null, longitude: null, elevationMeters: null, landAreaKm2: null });
    await expect(service.findByVillageId(villageId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects an empty update', async () => {
    await expect(service.update(villageId, {}, actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('searches Nominatim and returns settlement results only', async () => {
    http.get.mockReturnValue(of({ data: [
      { place_id: 1, lat: '32.2', lon: '35.0', display_name: 'Jayyous, West Bank', category: 'place', type: 'village' },
      { place_id: 2, lat: '32.1', lon: '35.1', display_name: 'A road', category: 'highway', type: 'residential' },
    ] }));
    const result = await service.searchLocation('Jayyus');
    expect(result.matchingSettlements).toBe(1);
    expect(result.results[0].latitude).toBe(32.2);
    expect(http.get).toHaveBeenCalled();
  });

  it('maps external search errors to 503', async () => {
    http.get.mockReturnValue(throwError(() => new Error('network')));
    await expect(service.searchLocation('Jayyus')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  // Additional domain service tests

  it('rejects a blank location search', async () => {
    await expect(service.searchLocation('   '))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(http.get).not.toHaveBeenCalled();
  });

  it('rejects an excessively long location search', async () => {
    await expect(service.searchLocation('a'.repeat(121)))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(http.get).not.toHaveBeenCalled();
  });

  it('updates geography coordinates and audits the change', async () => {
    const village = {
      id: villageId, latitude: new Prisma.Decimal(32),
      longitude: new Prisma.Decimal(35),
      elevationMeters: null, landAreaKm2: null
    };
    tx.village.findUnique.mockResolvedValue(village);
    tx.village.update.mockResolvedValue({
      ...village, latitude: new Prisma.Decimal(32.5)
    });
    const result = await service.update(villageId, {
      latitude: 32.5
    }, actor);
    expect(result.latitude).toBe(32.5);
    expect(result.longitude).toBe(35);
    expect(tx.auditLog.create).toHaveBeenCalled();
  });

  it('clears geography without deleting the village', async () => {
    tx.village.findUnique.mockResolvedValue({
      id: villageId, latitude: new Prisma.Decimal(32),
      longitude: new Prisma.Decimal(35),
      elevationMeters: 500, landAreaKm2: null
    });
    tx.village.update.mockResolvedValue({
      id: villageId, latitude: null, longitude: null,
      elevationMeters: null, landAreaKm2: null
    });
    await expect(service.remove(villageId, actor))
      .resolves.toEqual({ villageId, deleted: true });
    expect(tx.village.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: villageId },
        data: {
          latitude: null, longitude: null,
          elevationMeters: null, landAreaKm2: null
        }
      })
    );
    expect(tx.auditLog.create).toHaveBeenCalled();
  });
});
