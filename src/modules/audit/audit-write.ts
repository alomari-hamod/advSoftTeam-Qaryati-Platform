import { AuditAction, Prisma } from '@prisma/client';
import { currentRequestId } from '../../common/logging/request-context';

export async function writeAudit(
  tx: Prisma.TransactionClient,
  entityType: 'Village' | 'User',
  entityId: string,
  action: AuditAction,
  actorId: string | undefined,
  before?: Prisma.InputJsonValue,
  after?: Prisma.InputJsonValue,
): Promise<void> {
  await tx.auditLog.create({
    data: {
      entityType,
      entityId,
      action,
      actorId,
      requestId: currentRequestId(),
      before,
      after,
    },
  });
}

export function userAuditSnapshot(user: { role: string; isActive: boolean }) {
  return { role: user.role, isActive: user.isActive };
}
