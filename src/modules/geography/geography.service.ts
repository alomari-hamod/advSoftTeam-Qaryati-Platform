import { currentRequestId } from '../../common/logging/request-context';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { AuditAction, Prisma } from '@prisma/client';
import { firstValueFrom } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorIdentity } from '../../common/auth/actor';
import { CreateGeographyDto } from './dto/create-geography.dto';
import { UpdateGeographyDto } from './dto/update-geography.dto';

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  category?: string;
  type?: string;
}

const geographySelect = {
  id: true,
  latitude: true,
  longitude: true,
  elevationMeters: true,
  landAreaKm2: true,
} as const;

type GeographyRecord = Prisma.VillageGetPayload<{ select: typeof geographySelect }>;

@Injectable()
export class GeographyService {
  constructor(
    private readonly db: PrismaService,
    private readonly httpService: HttpService,
  ) {}

  async create(dto: CreateGeographyDto, actor: ActorIdentity) {
    return this.write(async (tx) => {
      const village = await tx.village.findUnique({
        where: { id: dto.villageId },
        select: geographySelect,
      });
      if (!village) throw new NotFoundException('Village not found');
      if (this.hasGeography(village)) {
        throw new ConflictException('Geographic information already exists for this village');
      }

      const updated = await tx.village.update({
        where: { id: dto.villageId },
        data: {
          latitude: new Prisma.Decimal(dto.latitude),
          longitude: new Prisma.Decimal(dto.longitude),
          elevationMeters: dto.elevation ?? null,
          landAreaKm2: dto.areaKm2 == null ? null : new Prisma.Decimal(dto.areaKm2),
        },
        select: geographySelect,
      });
      await this.audit(tx, actor, dto.villageId, AuditAction.CREATE, undefined, this.snapshot(updated));
      return this.toResponse(updated);
    });
  }

  async findByVillageId(villageId: string) {
    const village = await this.db.village.findUnique({
      where: { id: villageId },
      select: geographySelect,
    });
    if (!village || !this.hasCoordinates(village)) {
      throw new NotFoundException('Geographic information not found');
    }
    return this.toResponse(village);
  }

  async update(villageId: string, dto: UpdateGeographyDto, actor: ActorIdentity) {
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields provided');
    if ((dto.latitude as number | null | undefined) === null ||
        (dto.longitude as number | null | undefined) === null) {
      throw new BadRequestException('Use DELETE to clear geography coordinates');
    }

    return this.write(async (tx) => {
      const before = await tx.village.findUnique({ where: { id: villageId }, select: geographySelect });
      if (!before) throw new NotFoundException('Village not found');
      if (!this.hasCoordinates(before)) throw new NotFoundException('Geographic information not found');

      const latitude = dto.latitude !== undefined ? dto.latitude : before.latitude?.toNumber();
      const longitude = dto.longitude !== undefined ? dto.longitude : before.longitude?.toNumber();
      this.requireCoordinatePair(latitude, longitude);

      const after = await tx.village.update({
        where: { id: villageId },
        data: {
          ...(dto.latitude !== undefined ? { latitude: new Prisma.Decimal(dto.latitude) } : {}),
          ...(dto.longitude !== undefined ? { longitude: new Prisma.Decimal(dto.longitude) } : {}),
          ...(dto.elevation !== undefined ? { elevationMeters: dto.elevation } : {}),
          ...(dto.areaKm2 !== undefined ? { landAreaKm2: dto.areaKm2 === null ? null : new Prisma.Decimal(dto.areaKm2) } : {}),
        },
        select: geographySelect,
      });
      await this.audit(tx, actor, villageId, AuditAction.UPDATE, this.snapshot(before), this.snapshot(after));
      return this.toResponse(after);
    });
  }

  async remove(villageId: string, actor: ActorIdentity) {
    return this.write(async (tx) => {
      const before = await tx.village.findUnique({ where: { id: villageId }, select: geographySelect });
      if (!before || !this.hasGeography(before)) {
        throw new NotFoundException('Geographic information not found');
      }
      const after = await tx.village.update({
        where: { id: villageId },
        data: {
          latitude: null,
          longitude: null,
          elevationMeters: null,
          landAreaKm2: null,
        },
        select: geographySelect,
      });
      await this.audit(tx, actor, villageId, AuditAction.UPDATE, this.snapshot(before), this.snapshot(after));
      return { villageId, deleted: true };
    });
  }

  async searchLocation(name: string) {
    const searchName = name?.trim();
    if (!searchName) throw new BadRequestException('Location name is required');
    if (searchName.length > 120) throw new BadRequestException('Location name must not exceed 120 characters');

    const aliases: Record<string, string> = {
      jayyus: 'جيوس',
      jayyous: 'جيوس',
    };
    const queryName = aliases[searchName.toLowerCase()] ?? searchName;

    let results: NominatimResult[];
    try {
      const response = await firstValueFrom(
        this.httpService.get<NominatimResult[]>(
          'https://nominatim.openstreetmap.org/search',
          {
            params: {
              q: queryName,
              countrycodes: 'ps',
              format: 'jsonv2',
              addressdetails: 1,
              limit: 20,
            },
            headers: {
              'User-Agent': 'QaryatiPlatform/1.0 (academic project)',
              'Accept-Language': 'en',
            },
          },
        ),
      );
      results = Array.isArray(response.data) ? response.data : [];
    } catch {
      throw new ServiceUnavailableException('External location search service is unavailable');
    }

    const allowedTypes = new Set(['city', 'town', 'village', 'hamlet']);
    const settlements = results
      .filter((place) => place.category === 'place' && allowedTypes.has(place.type ?? ''))
      .map((place) => ({
        placeId: place.place_id,
        name: place.display_name,
        latitude: Number(place.lat),
        longitude: Number(place.lon),
        category: place.category,
        type: place.type,
      }))
      .filter((place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude));

    return {
      totalResults: results.length,
      matchingSettlements: settlements.length,
      results: settlements,
    };
  }

  private hasCoordinates(record: GeographyRecord) {
    return record.latitude !== null && record.longitude !== null;
  }

  private hasGeography(record: GeographyRecord) {
    return record.latitude !== null || record.longitude !== null ||
      record.elevationMeters !== null || record.landAreaKm2 !== null;
  }

  private requireCoordinatePair(latitude?: number | null, longitude?: number | null) {
    const hasLatitude = latitude !== undefined && latitude !== null;
    const hasLongitude = longitude !== undefined && longitude !== null;
    if (hasLatitude !== hasLongitude) {
      throw new BadRequestException('Latitude and longitude must be provided together');
    }
  }

  private toResponse(record: GeographyRecord) {
    if (!this.hasCoordinates(record)) throw new NotFoundException('Geographic information not found');
    return {
      villageId: record.id,
      latitude: record.latitude!.toNumber(),
      longitude: record.longitude!.toNumber(),
      ...(record.elevationMeters !== null ? { elevation: record.elevationMeters } : {}),
      ...(record.landAreaKm2 !== null ? { areaKm2: record.landAreaKm2.toNumber() } : {}),
    };
  }

  private snapshot(record: GeographyRecord): Prisma.InputJsonObject {
    return {
      villageId: record.id,
      latitude: record.latitude?.toString() ?? null,
      longitude: record.longitude?.toString() ?? null,
      elevation: record.elevationMeters,
      areaKm2: record.landAreaKm2?.toString() ?? null,
    };
  }

  private async audit(tx: Prisma.TransactionClient, actor: ActorIdentity, entityId: string, action: AuditAction, before?: Prisma.InputJsonValue, after?: Prisma.InputJsonValue) {
    await tx.auditLog.create({
      data: {
        requestId: currentRequestId(),
        actorId: actor.id,
        entityType: 'VillageGeography',
        entityId,
        action,
        ...(before !== undefined ? { before } : {}),
        ...(after !== undefined ? { after } : {}),
      },
    });
  }

  private async write<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.db.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2034') {
            if (attempt < 2) continue;
            throw new ConflictException('Concurrent modification; please retry');
          }
          if (error.code === 'P2025') throw new NotFoundException('Village not found');
        }
        throw error;
      }
    }
    throw new ConflictException('Concurrent modification; please retry');
  }
}
