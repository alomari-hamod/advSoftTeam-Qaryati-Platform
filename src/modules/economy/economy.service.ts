import { currentRequestId } from '../../common/logging/request-context';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction, EconomicActivityType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorIdentity } from '../../common/auth/actor';
import { CreateEconomicActivityDto } from './dto/create-economic-activity.dto';
import { UpdateEconomicActivityDto } from './dto/update-economic-activity.dto';

const activityInclude = {
  source: {
    select: { id: true, title: true, publisher: true, type: true, url: true, isActive: true },
  },
} as const;

@Injectable()
export class EconomyService {
  constructor(private readonly db: PrismaService) {}

  async findByVillage(villageId: string) {
    await this.requireVillage(this.db, villageId);
    const activities = await this.db.economicActivity.findMany({
      where: { villageId },
      include: activityInclude,
      orderBy: [{ type: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });
    return activities.map((activity) => this.toResponse(activity));
  }

  async create(dto: CreateEconomicActivityDto, actor: ActorIdentity) {
    return this.write(async (tx) => {
      await this.requireVillage(tx, dto.villageId);
      await this.requireActiveSource(tx, dto.sourceId);
      const activity = await tx.economicActivity.create({
        data: {
          villageId: dto.villageId,
          name: dto.name.trim(),
          type: dto.type,
          description: dto.description ?? null,
          sourceId: dto.sourceId ?? null,
        },
        include: activityInclude,
      });
      await this.audit(tx, actor, activity.id, AuditAction.CREATE, undefined, this.snapshot(activity));
      return this.toResponse(activity);
    });
  }

  async update(id: string, dto: UpdateEconomicActivityDto, actor: ActorIdentity) {
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields provided');
    return this.write(async (tx) => {
      const before = await tx.economicActivity.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Economic activity not found');
      await this.requireActiveSource(tx, dto.sourceId);

      const data: Prisma.EconomicActivityUpdateInput = {};
      if (dto.name !== undefined) data.name = dto.name.trim();
      if (dto.type !== undefined) data.type = dto.type;
      if (dto.description !== undefined) data.description = dto.description;
      if (dto.sourceId !== undefined) data.source = dto.sourceId === null
        ? { disconnect: true }
        : { connect: { id: dto.sourceId } };

      const after = await tx.economicActivity.update({ where: { id }, data, include: activityInclude });
      await this.audit(tx, actor, id, AuditAction.UPDATE, this.snapshot(before), this.snapshot(after));
      return this.toResponse(after);
    });
  }

  async remove(id: string, actor: ActorIdentity) {
    return this.write(async (tx) => {
      const before = await tx.economicActivity.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Economic activity not found');
      await tx.economicActivity.delete({ where: { id } });
      await this.audit(tx, actor, id, AuditAction.ARCHIVE, this.snapshot(before), { deleted: true });
      return { id, deleted: true };
    });
  }

  private toResponse(activity: Prisma.EconomicActivityGetPayload<{ include: typeof activityInclude }>) {
    return {
      id: activity.id,
      villageId: activity.villageId,
      name: activity.name,
      type: activity.type.toLowerCase() as Lowercase<EconomicActivityType>,
      description: activity.description,
      sourceId: activity.sourceId,
      source: activity.source,
    };
  }

  private snapshot(activity: {
    id: string; villageId: string; name: string; type: EconomicActivityType;
    description: string | null; sourceId: string | null;
  }): Prisma.InputJsonObject {
    return {
      id: activity.id,
      villageId: activity.villageId,
      name: activity.name,
      type: activity.type,
      description: activity.description,
      sourceId: activity.sourceId,
    };
  }

  private async requireVillage(tx: Prisma.TransactionClient | PrismaService, villageId: string) {
    const village = await tx.village.findUnique({ where: { id: villageId }, select: { id: true } });
    if (!village) throw new NotFoundException('Village not found');
  }

  private async requireActiveSource(tx: Prisma.TransactionClient | PrismaService, sourceId?: string | null) {
    if (sourceId == null) return;
    const source = await tx.source.findUnique({ where: { id: sourceId }, select: { isActive: true } });
    if (!source?.isActive) throw new BadRequestException('An existing active source is required');
  }

  private async audit(tx: Prisma.TransactionClient, actor: ActorIdentity, entityId: string, action: AuditAction, before?: Prisma.InputJsonValue, after?: Prisma.InputJsonValue) {
    await tx.auditLog.create({
      data: {
        requestId: currentRequestId(),
        actorId: actor.id,
        entityType: 'EconomicActivity',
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
