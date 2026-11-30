
import {
  BadRequestException, ConflictException, Injectable, NotFoundException
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Source } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { ActorIdentity } from '../common/auth/actor';
import { paginationMeta } from '../common/pagination.dto';
import {
  CreateSourceDto, ListSourcesQueryDto, UpdateSourceDto
} from './dto/source.dto';

@Injectable()
export class SourcesService {
  constructor(private readonly db: PrismaService) {}

  async list(query: ListSourcesQueryDto) {
    const where: Prisma.SourceWhereInput = {
      ...(query.type ? { type: query.type } : {}),
      ...(query.search ? {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { publisher: { contains: query.search, mode: 'insensitive' } },
          { referenceCode: { contains: query.search, mode: 'insensitive' } },
        ]
      } : {}),
    };

    const [total, data] = await this.db.$transaction([
      this.db.source.count({ where }),
      this.db.source.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit
      }),
    ]);

    return {
      data,
      meta: paginationMeta(query.page, query.limit, total)
    };
  }

  async get(id: string) {
    const source = await this.db.source.findUnique({
      where: { id }
    });

    if (!source) {
      throw new NotFoundException('Source not found');
    }

    return source;
  }

  async create(
    dto: CreateSourceDto,
    actor: ActorIdentity,
    requestId: string | null = null
  ) {
    this.checkYear(dto.publishedYear);

    try {
      return await this.db.$transaction(async tx => {
        const source = await tx.source.create({
          data: {
            ...dto,
            createdById: actor.id
          }
        });

        await tx.auditLog.create({
          data: {
            entityType: 'Source',
            entityId: source.id,
            actorId: actor.id,
            action: 'CREATE',
            requestId,
            after: this.auditSnapshot(source)
          }
        });

        return source;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Source reference code already exists');
      }
      throw error;
    }
  }

  async update(
    id: string,
    dto: UpdateSourceDto,
    actor: ActorIdentity,
    requestId: string | null = null
  ) {
    this.checkYear(dto.publishedYear);
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('No fields provided');
    }

    try {
      return await this.db.$transaction(async tx => {
        const before = await tx.source.findUnique({
          where: { id }
        });

        if (!before) {
          throw new NotFoundException('Source not found');
        }

        const source = await tx.source.update({
          where: { id },
          data: dto
        });

        await tx.auditLog.create({
          data: {
            entityType: 'Source',
            entityId: id,
            actorId: actor.id,
            action: 'UPDATE',
            requestId,
            before: this.auditSnapshot(before),
            after: this.auditSnapshot(source)
          }
        });

        return source;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Source reference code already exists');
      }
      throw error;
    }
  }

  private auditSnapshot(source: Source) {
    return {
      title: source.title,
      publisher: source.publisher,
      type: source.type,
      referenceCode: source.referenceCode,
      url: source.url,
      publishedYear: source.publishedYear,
      citationNote: source.citationNote,
      isActive: source.isActive
    };
  }

  private checkYear(year?: number) {
    if (
      year !== undefined &&
      year > new Date().getUTCFullYear()
    ) {
      throw new BadRequestException(
        'Publication year cannot be in the future'
      );
    }
  }
}
