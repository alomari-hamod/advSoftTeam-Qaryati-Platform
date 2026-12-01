import { ApiProperty } from '@nestjs/swagger';
import { AuditAction, Prisma } from '@prisma/client';

class AuditEntryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  actorId: string | null;

  @ApiProperty()
  entityType: string;

  @ApiProperty({ format: 'uuid' })
  entityId: string;

  @ApiProperty({ enum: AuditAction })
  action: AuditAction;

  @ApiProperty({ type: 'object', nullable: true, additionalProperties: true })
  before: Prisma.JsonValue;

  @ApiProperty({ type: 'object', nullable: true, additionalProperties: true })
  after: Prisma.JsonValue;

  @ApiProperty({ type: String, nullable: true })
  requestId: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

class AuditPageMetaDto {
  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  total: number;

  @ApiProperty()
  totalPages: number;
}

export class AuditPageDto {
  @ApiProperty({ type: [AuditEntryDto] })
  data: AuditEntryDto[];

  @ApiProperty({ type: AuditPageMetaDto })
  meta: AuditPageMetaDto;
}
