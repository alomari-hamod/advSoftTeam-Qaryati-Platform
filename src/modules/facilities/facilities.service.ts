import { currentRequestId } from '../../common/logging/request-context';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction, FacilityType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorIdentity } from '../../common/auth/actor';
import { CreateFacilityDto } from './dto/create-facility.dto';
import { UpdateFacilityDto } from './dto/update-facility.dto';

@Injectable()
export class FacilitiesService {
  constructor(private readonly db: PrismaService) {}

  async findByVillage(villageId: string) {
    await this.requireVillage(this.db, villageId);
    const facilities = await this.db.facility.findMany({
      where: { villageId },
      orderBy: [{ type: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });
    return facilities.map((facility) => this.toResponse(facility));
  }

  async create(dto: CreateFacilityDto, actor: ActorIdentity) {
    return this.write(async (tx) => {
      await this.requireVillage(tx, dto.villageId);
      const facility = await tx.facility.create({
        data: {
          villageId: dto.villageId,
          name: dto.name.trim(),
          type: dto.type,
          description: dto.description ?? null,
        },
      });
      await this.audit(tx, actor, facility.id, AuditAction.CREATE, undefined, this.snapshot(facility));
      return this.toResponse(facility);
    });
  }

  async update(id: string, dto: UpdateFacilityDto, actor: ActorIdentity) {
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields provided');
    return this.write(async (tx) => {
      const before = await tx.facility.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Facility not found');
      const data: Prisma.FacilityUpdateInput = {};
      if (dto.name !== undefined) data.name = dto.name.trim();
      if (dto.type !== undefined) data.type = dto.type;
      if (dto.description !== undefined) data.description = dto.description;
      const after = await tx.facility.update({ where: { id }, data });
      await this.audit(tx, actor, id, AuditAction.UPDATE, this.snapshot(before), this.snapshot(after));
      return this.toResponse(after);
    });
  }

  async remove(id: string, actor: ActorIdentity) {
    return this.write(async (tx) => {
      const before = await tx.facility.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Facility not found');
      await tx.facility.delete({ where: { id } });
      await this.audit(tx, actor, id, AuditAction.ARCHIVE, this.snapshot(before), { deleted: true });
      return { id, deleted: true };
    });
  }

  private toResponse(facility: { id: string; villageId: string; name: string; type: FacilityType; description: string | null; createdAt: Date }) {
    return {
      id: facility.id,
      villageId: facility.villageId,
      name: facility.name,
      type: facility.type.toLowerCase(),
      description: facility.description,
      createdAt: facility.createdAt,
    };
  }

  private snapshot(facility: { id: string; villageId: string; name: string; type: FacilityType; description: string | null; createdAt: Date }): Prisma.InputJsonObject {
    return {
      id: facility.id,
      villageId: facility.villageId,
      name: facility.name,
      type: facility.type,
      description: facility.description,
      createdAt: facility.createdAt.toISOString(),
    };
  }

  private async requireVillage(tx: Prisma.TransactionClient | PrismaService, villageId: string) {
    const village = await tx.village.findUnique({ where: { id: villageId }, select: { id: true } });
    if (!village) throw new NotFoundException('Village not found');
  }

  private async audit(tx: Prisma.TransactionClient, actor: ActorIdentity, entityId: string, action: AuditAction, before?: Prisma.InputJsonValue, after?: Prisma.InputJsonValue) {
    await tx.auditLog.create({
      data: {
        requestId: currentRequestId(),
        actorId: actor.id,
        entityType: 'Facility',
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
          if (error.code === 'P2025') throw new NotFoundException('Record not found');
          if (error.code === 'P2003') throw new ConflictException('Related record is missing or in use');
        }
        throw error;
      }
    }
    throw new ConflictException('Concurrent modification; please retry');
  }
}
