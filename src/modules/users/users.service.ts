import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';

import { AuditAction, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { UserResponseDto } from '../auth/responses/user-response.dto';
import { userAuditSnapshot, writeAudit } from '../audit/audit-write';

const USER_SELECT = {
  id: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async findAll(): Promise<UserResponseDto[]> {
    return this.prisma.user.findMany({
      select: USER_SELECT,
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: USER_SELECT,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async updateRole(
    id: string,
    role: UserRole,
    actorId: string,
  ): Promise<UserResponseDto> {
    if (id === actorId && role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Administrators cannot downgrade their own role',
      );
    }

    return this.updateAccount(id, actorId, { role });
  }

  async updateStatus(
    id: string,
    isActive: boolean,
    actorId: string,
  ): Promise<UserResponseDto> {
    if (id === actorId && !isActive) {
      throw new ForbiddenException(
        'Administrators cannot deactivate their own account',
      );
    }

    return this.updateAccount(id, actorId, { isActive });
  }

  private updateAccount(
    id: string,
    actorId: string,
    data: { role?: UserRole; isActive?: boolean },
  ): Promise<UserResponseDto> {
    return this.write(async (tx) => {
      await this.requireActiveAdmin(tx, actorId);
      const before = await tx.user.findUnique({
        where: { id },
        select: { role: true, isActive: true },
      });
      if (!before) throw new NotFoundException('User not found');
      const after = await tx.user.update({
        where: { id },
        data,
        select: USER_SELECT,
      });
      await writeAudit(tx, 'User', id, AuditAction.UPDATE, actorId,
        userAuditSnapshot(before), userAuditSnapshot(after));
      return after;
    });
  }

  private async requireActiveAdmin(
    tx: Prisma.TransactionClient,
    actorId: string,
  ): Promise<void> {
    const actor = await tx.user.findUnique({
      where: { id: actorId },
      select: {
        role: true,
        isActive: true,
      },
    });

    if (
      !actor ||
      !actor.isActive ||
      actor.role !== UserRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Active administrator privileges are required',
      );
    }
  }

  private async write<T>(
    operation: (
      tx: Prisma.TransactionClient,
    ) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(
          operation,
          {
            isolationLevel:
              Prisma.TransactionIsolationLevel.Serializable,
          },
        );
      } catch (error) {
        if (
          error instanceof
          Prisma.PrismaClientKnownRequestError
        ) {
          if (error.code === 'P2025') {
            throw new NotFoundException('User not found');
          }

          if (error.code === 'P2034') {
            if (attempt < 2) {
              continue;
            }

            throw new ConflictException(
              'Concurrent account modification. Please retry.',
            );
          }
        }

        throw error;
      }
    }

    throw new ConflictException(
      'Account modification could not be completed',
    );
  }
}
