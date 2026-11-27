import {
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import * as bcrypt from 'bcrypt';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Authentication API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;

  const runId = randomUUID();

  const email = `auth-${runId}@example.com`;
  const password = 'QaryatiTest123!';

  let userId: string;
  let accessToken: string;

  jest.setTimeout(30000);

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    prisma = moduleFixture.get(PrismaService);
    jwtService = moduleFixture.get(JwtService);

    app.setGlobalPrefix('api/v1');

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    app.useGlobalFilters(new HttpExceptionFilter());

    await app.init();

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(201);

    userId = response.body.id;

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);

    accessToken = login.body.accessToken;
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.user.deleteMany({
          where: { email },
        });
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  // REGISTER

  it('should register an active VIEWER account', async () => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
    });

    expect(user.id).toBe(userId);
    expect(user.role).toBe(UserRole.VIEWER);
    expect(user.isActive).toBe(true);
  });

  it('should store a bcrypt password hash', async () => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
    });

    expect(user.passwordHash).not.toBe(password);

    expect(
      await bcrypt.compare(password, user.passwordHash),
    ).toBe(true);
  });

  it('should reject duplicate registration', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(409);
  });

  it('should reject an invalid email', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'invalid-email',
        password,
      })
      .expect(400);
  });

  it('should reject a short password', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,
        password: '123',
      })
      .expect(400);
  });

  it('should reject role assignment during registration', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,
        password,
        role: UserRole.ADMIN,
      })
      .expect(400);
  });

  // LOGIN

  it('should return a valid access token', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);

    expect(response.body.accessToken).toEqual(
      expect.any(String),
    );

    expect(response.body.tokenType).toBe('Bearer');
    expect(response.body.expiresIn).toBe(900);
    expect(response.body.user.id).toBe(userId);

    expect(response.body.user.passwordHash)
      .toBeUndefined();

    expect(response.body.user.password)
      .toBeUndefined();
  });

  it('should reject an incorrect password', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email,
        password: 'WrongPassword123!',
      })
      .expect(401);
  });

  it('should reject an unknown account', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: `unknown-${runId}@example.com`,
        password,
      })
      .expect(401);
  });

  // JWT AUTHENTICATION

  it('should return the authenticated user', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body.id).toBe(userId);
    expect(response.body.email).toBe(email);
    expect(response.body.role).toBe(UserRole.VIEWER);
    expect(response.body.passwordHash).toBeUndefined();
  });

  it('should reject a missing access token', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .expect(401);
  });

  it('should reject an invalid access token', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('should reject a token with a modified signature', async () => {
    const parts = accessToken.split('.');

    parts[2] =
      (parts[2][0] === 'a' ? 'b' : 'a') +
      parts[2].slice(1);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${parts.join('.')}`)
      .expect(401);
  });

  it('should reject an expired access token', async () => {
    const expiredToken = await jwtService.signAsync(
      { sub: userId },
      {
        secret: process.env.JWT_SECRET,
        algorithm: 'HS256',
        expiresIn: -60,
        issuer: process.env.JWT_ISSUER || 'qaryati-auth',
        audience: process.env.JWT_AUDIENCE || 'qaryati-api',
      },
    );

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
  });

  it('should reject a token with an incorrect issuer', async () => {
    const token = await jwtService.signAsync(
      { sub: userId },
      {
        secret: process.env.JWT_SECRET,
        algorithm: 'HS256',
        expiresIn: 900,
        issuer: 'invalid-issuer',
        audience: process.env.JWT_AUDIENCE || 'qaryati-api',
      },
    );

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  it('should reject a token with an incorrect audience', async () => {
    const token = await jwtService.signAsync(
      { sub: userId },
      {
        secret: process.env.JWT_SECRET,
        algorithm: 'HS256',
        expiresIn: 900,
        issuer: process.env.JWT_ISSUER || 'qaryati-auth',
        audience: 'invalid-audience',
      },
    );

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  // ACCOUNT STATUS

  it('should reject inactive accounts and their existing tokens', async () => {
    await prisma.user.update({
      where: { id: userId },
      data: { isActive: false },
    });

    try {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(401);

      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(401);
    } finally {
      await prisma.user.update({
        where: { id: userId },
        data: { isActive: true },
      });
    }
  });

  // RBAC

  it('should prevent VIEWER from accessing user management', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
  });

  it('should apply role changes to existing tokens', async () => {
    await prisma.user.update({
      where: { id: userId },
      data: { role: UserRole.ADMIN },
    });

    try {
      const response = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.role).toBe(UserRole.ADMIN);

      await request(app.getHttpServer())
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
    } finally {
      await prisma.user.update({
        where: { id: userId },
        data: { role: UserRole.VIEWER },
      });
    }

    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
  });
});