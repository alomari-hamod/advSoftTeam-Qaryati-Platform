
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuditAction, Prisma, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { UserResponseDto } from './responses/user-response.dto';
import { AuthResponseDto } from './responses/auth-response.dto';
import { userAuditSnapshot, writeAudit } from '../audit/audit-write';

const PASSWORD_SALT_ROUNDS = 12;
const MAX_PASSWORD_BYTES = 72;
const ACCESS_TOKEN_TTL = 900;

const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  'qaryati-dummy-password-not-for-login',
  PASSWORD_SALT_ROUNDS,
);

const USER_SELECT = {
  id: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(
    dto: RegisterDto,
  ): Promise<UserResponseDto> {
    const email = dto.email.trim().toLowerCase();

    if (
      Buffer.byteLength(dto.password, 'utf8') >
      MAX_PASSWORD_BYTES
    ) {
      throw new BadRequestException(
        'Password must not exceed 72 bytes',
      );
    }

    const existingUser =
      await this.prisma.user.findUnique({
        where: { email },
        select: { id: true },
      });

    if (existingUser) {
      throw new ConflictException(
        'Email is already registered',
      );
    }

    const passwordHash = await bcrypt.hash(
      dto.password,
      PASSWORD_SALT_ROUNDS,
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { email, passwordHash, role: UserRole.VIEWER, isActive: true },
          select: USER_SELECT,
        });
        await writeAudit(tx, 'User', user.id, AuditAction.CREATE, user.id,
          undefined, userAuditSnapshot(user));
        return user;
      });
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Email is already registered',
        );
      }

      throw error;
    }
  }

  async login(
    dto: LoginDto,
  ): Promise<AuthResponseDto> {
    const email = dto.email.trim().toLowerCase();

    if (
      Buffer.byteLength(dto.password, 'utf8') >
      MAX_PASSWORD_BYTES
    ) {
      throw new UnauthorizedException(
        'Invalid email or password',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        ...USER_SELECT,
        passwordHash: true,
      },
    });

   const isPasswordValid = await bcrypt.compare(
  dto.password,
  user?.passwordHash ?? DUMMY_PASSWORD_HASH,
);

if (!user || !isPasswordValid || !user.isActive) {
  throw new UnauthorizedException(
    'Invalid email or password',
  );
}

    const safeUser: UserResponseDto = {
      id: user.id,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };

    const accessToken =
      await this.generateAccessToken(user.id);

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_TTL,
      user: safeUser,
    };
  }


async getCurrentUser(
  userId: string,
): Promise<UserResponseDto> {
  const user = await this.prisma.user.findUnique({
    where: { id: userId },
    select: USER_SELECT,
  });

  if (!user?.isActive) {
    throw new UnauthorizedException(
      'Inactive or missing account',
    );
  }

  return user;
}


  private async generateAccessToken(
    userId: string,
  ): Promise<string> {
    const secret = process.env.JWT_SECRET;

    if (
      !secret ||
      secret.length < 32 ||
      secret.startsWith('REPLACE_')
    ) {
      throw new InternalServerErrorException(
        'Authentication configuration is invalid',
      );
    }

    return this.jwtService.signAsync(
      {
        sub: userId,
      },
      {
        secret,
        algorithm: 'HS256',
        expiresIn: ACCESS_TOKEN_TTL,
        issuer:
          process.env.JWT_ISSUER || 'qaryati-auth',
        audience:
          process.env.JWT_AUDIENCE || 'qaryati-api',
      },
    );
  }
}
