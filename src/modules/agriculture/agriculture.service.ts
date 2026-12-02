import { currentRequestId } from '../../common/logging/request-context';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActorIdentity } from '../../common/auth/actor';
import { CreateCropDto } from './dto/create-crop.dto';
import { UpdateCropDto } from './dto/update-crop.dto';

const cropInclude = {
  source: {
    select: {
      id: true,
      title: true,
      publisher: true,
      type: true,
      url: true,
      isActive: true,
    },
  },
} as const;

@Injectable()
export class AgricultureService {
  constructor(private readonly db: PrismaService) {}

  async findByVillage(villageId: string) {
    await this.requireVillage(this.db, villageId);
    const items = await this.db.agricultureItem.findMany({
      where: { villageId },
      include: cropInclude,
      orderBy: [{ cropName: 'asc' }, { id: 'asc' }],
    });
    return items.map((item) => this.toResponse(item));
  }

  async create(dto: CreateCropDto, actor: ActorIdentity) {
    return this.write(async (tx) => {
      await this.requireVillage(tx, dto.villageId);
      await this.requireActiveSource(tx, dto.sourceId);

      const item = await tx.agricultureItem.create({
        data: {
          villageId: dto.villageId,
          cropName: dto.name.trim(),
          description: dto.description ?? null,
          sourceId: dto.sourceId ?? null,
        },
        include: cropInclude,
      });

      await this.audit(tx, actor, item.id, AuditAction.CREATE, undefined, this.snapshot(item));
      return this.toResponse(item);
    });
  }

  async update(id: string, dto: UpdateCropDto, actor: ActorIdentity) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('No fields provided');
    }

    return this.write(async (tx) => {
      const before = await tx.agricultureItem.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Crop not found');
      await this.requireActiveSource(tx, dto.sourceId);

      const data: Prisma.AgricultureItemUpdateInput = {};
      if (dto.name !== undefined) data.cropName = dto.name.trim();
      if (dto.description !== undefined) data.description = dto.description;
      if (dto.sourceId !== undefined) data.source = dto.sourceId === null
        ? { disconnect: true }
        : { connect: { id: dto.sourceId } };

      const after = await tx.agricultureItem.update({
        where: { id },
        data,
        include: cropInclude,
      });
      await this.audit(tx, actor, id, AuditAction.UPDATE, this.snapshot(before), this.snapshot(after));
      return this.toResponse(after);
    });
  }

  async remove(id: string, actor: ActorIdentity) {
    return this.write(async (tx) => {
      const before = await tx.agricultureItem.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Crop not found');
      await tx.agricultureItem.delete({ where: { id } });
      await this.audit(tx, actor, id, AuditAction.ARCHIVE, this.snapshot(before), { deleted: true });
      return { id, deleted: true };
    });
  }

  private toResponse(item: Prisma.AgricultureItemGetPayload<{ include: typeof cropInclude }>) {
    return {
      id: item.id,
      villageId: item.villageId,
      name: item.cropName,
      description: item.description,
      sourceId: item.sourceId,
      source: item.source,
    };
  }

  private snapshot(item: {
    id: string; villageId: string; cropName: string;
    description: string | null; sourceId: string | null;
  }): Prisma.InputJsonObject {
    return {
      id: item.id,
      villageId: item.villageId,
      name: item.cropName,
      description: item.description,
      sourceId: item.sourceId,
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

  private async audit(
    tx: Prisma.TransactionClient,
    actor: ActorIdentity,
    entityId: string,
    action: AuditAction,
    before?: Prisma.InputJsonValue,
    after?: Prisma.InputJsonValue,
  ) {
    await tx.auditLog.create({
      data: {
        requestId: currentRequestId(),
        actorId: actor.id,
        entityType: 'AgricultureItem',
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
        return await this.db.$transaction(work, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2034') {
            if (attempt < 2) continue;
            throw new ConflictException('Concurrent modification; please retry');
          }
          if (error.code === 'P2002') throw new ConflictException('This crop already exists for the village');
          if (error.code === 'P2025') throw new NotFoundException('Record not found');
          if (error.code === 'P2003') throw new ConflictException('Related record is missing or in use');
        }
        throw error;
      }
    }
    throw new ConflictException('Concurrent modification; please retry');
  }
}
