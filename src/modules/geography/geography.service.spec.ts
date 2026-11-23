
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { AxiosResponse } from 'axios';
import { GeographyService } from './geography.service';

describe('GeographyService', () => {
  let service: GeographyService;
  let httpService: { get: jest.Mock };

  const villageId = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(async () => {
    httpService = {
      get: jest.fn(),
    };

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          GeographyService,
          {
            provide: HttpService,
            useValue: httpService,
          },
        ],
      }).compile();

    service = module.get<GeographyService>(GeographyService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create geographic information', () => {
    const result = service.create({
      villageId,
      latitude: 32.19,
      longitude: 34.97,
    });

    expect(result.villageId).toBe(villageId);
    expect(result.latitude).toBe(32.19);
    expect(result.longitude).toBe(34.97);
  });

  it('should reject duplicate geographic information', () => {
    service.create({
      villageId,
      latitude: 32.19,
      longitude: 34.97,
    });

    expect(() =>
      service.create({
        villageId,
        latitude: 32.2,
        longitude: 35.0,
      }),
    ).toThrow(ConflictException);
  });

  it('should find geography by village ID', () => {
    service.create({
      villageId,
      latitude: 32.19,
      longitude: 34.97,
    });

    const result = service.findByVillageId(villageId);

    expect(result.latitude).toBe(32.19);
  });

  it('should throw NotFoundException for missing geography', () => {
    expect(() => service.findByVillageId(villageId)).toThrow(
      NotFoundException,
    );
  });

  it('should update geographic information', () => {
    service.create({
      villageId,
      latitude: 32.19,
      longitude: 34.97,
    });

    const result = service.update(villageId, {
      latitude: 32.21,
    });

    expect(result.latitude).toBe(32.21);
    expect(result.longitude).toBe(34.97);
  });

  it('should reject an empty update', () => {
    expect(() => service.update(villageId, {})).toThrow(
      BadRequestException,
    );
  });

  it('should delete geographic information', () => {
    service.create({
      villageId,
      latitude: 32.19,
      longitude: 34.97,
    });

    const result = service.remove(villageId);

    expect(result.message).toBe(
      'Geographic information deleted successfully',
    );

    expect(() => service.findByVillageId(villageId)).toThrow(
      NotFoundException,
    );
  });

  it('should reject an empty location search', async () => {
    await expect(service.searchLocation('  ')).rejects.toThrow(
      BadRequestException,
    );

    expect(httpService.get).not.toHaveBeenCalled();
  });

  it('should return village search results from OpenStreetMap', async () => {
    const response = {
      data: [
        {
          place_id: 211131046,
          lat: '32.2007128',
          lon: '35.0354456',
          display_name: 'Jayyous, West Bank',
          category: 'place',
          type: 'village',
        },
      ],
    } as AxiosResponse;

    httpService.get.mockReturnValue(of(response));

    const result = await service.searchLocation('Jayyus');

    expect(result.totalResults).toBe(1);
    expect(result.matchingSettlements).toBe(1);
    expect(result.results[0]).toEqual({
      placeId: 211131046,
      name: 'Jayyous, West Bank',
      latitude: 32.2007128,
      longitude: 35.0354456,
      category: 'place',
      type: 'village',
    });

    expect(httpService.get).toHaveBeenCalled();
  });

  it('should handle external API failures', async () => {
    httpService.get.mockReturnValue(
      throwError(() => new Error('Network error')),
    );

    await expect(
      service.searchLocation('Jayyus'),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
