import {
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Users API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const runId = randomUUID();
  const adminEmail = `admin-${runId}@example.com`;
  const viewerEmail = `viewer-${runId}@example.com`;
  const password = 'QaryatiTest123!';

  let adminId: string;
  let viewerId: string;

  let adminToken: string;
  let viewerToken: string;

  jest.setTimeout(30000);

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get(PrismaService);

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

    const admin = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: adminEmail,
        password,
      })
      .expect(201);

    adminId = admin.body.id;

    await prisma.user.update({
      where: { id: adminId },
      data: { role: UserRole.ADMIN },
    });

    const viewer = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: viewerEmail,
        password,
      })
      .expect(201);

    viewerId = viewer.body.id;

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: adminEmail,
        password,
      })
      .expect(200);

    adminToken = adminLogin.body.accessToken;

    const viewerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: viewerEmail,
        password,
      })
      .expect(200);

    viewerToken = viewerLogin.body.accessToken;
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.user.deleteMany({
          where: {
            email: {
              in: [adminEmail, viewerEmail],
            },
          },
        });
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  // LIST USERS

  it('should allow ADMIN to list users', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);

    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: adminId }),
        expect.objectContaining({ id: viewerId }),
      ]),
    );

    for (const user of response.body) {
      expect(user.passwordHash).toBeUndefined();
      expect(user.password).toBeUndefined();
    }
  });

  it('should reject unauthenticated access', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .expect(401);
  });

  it('should reject VIEWER access', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${viewerToken}`)
      .expect(403);
  });

  // GET USER

  it('should allow ADMIN to get a user by ID', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/users/${viewerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.id).toBe(viewerId);
    expect(response.body.email).toBe(viewerEmail);
    expect(response.body.passwordHash).toBeUndefined();
  });

  it('should reject an invalid user ID', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users/invalid-id')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
  });

  it('should return 404 for a missing user', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/users/${randomUUID()}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  // ROLE MANAGEMENT

  it('should allow ADMIN to update a user role', async () => {
    try {
      const response = await request(app.getHttpServer())
        .patch(`/api/v1/users/${viewerId}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: UserRole.EDITOR })
        .expect(200);

      expect(response.body.role).toBe(UserRole.EDITOR);

      const me = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(200);

      expect(me.body.role).toBe(UserRole.EDITOR);
    } finally {
      await prisma.user.update({
        where: { id: viewerId },
        data: { role: UserRole.VIEWER },
      });
    }
  });

  it('should reject an invalid role', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${viewerId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'SUPER_ADMIN' })
      .expect(400);
  });

  it('should prevent VIEWER from changing roles', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${viewerId}/role`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ role: UserRole.ADMIN })
      .expect(403);
  });

  it('should prevent ADMIN from downgrading their own role', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${adminId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: UserRole.VIEWER })
      .expect(403);
  });

  // ACCOUNT STATUS

  it('should allow ADMIN to deactivate and reactivate a user', async () => {
    try {
      const response = await request(app.getHttpServer())
        .patch(`/api/v1/users/${viewerId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: false })
        .expect(200);

      expect(response.body.isActive).toBe(false);

      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${viewerToken}`)
        .expect(401);

      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: viewerEmail,
          password,
        })
        .expect(401);

      const reactivated = await request(app.getHttpServer())
        .patch(`/api/v1/users/${viewerId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: true })
        .expect(200);

      expect(reactivated.body.isActive).toBe(true);

      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({
          email: viewerEmail,
          password,
        })
        .expect(200);
    } finally {
      await prisma.user.update({
        where: { id: viewerId },
        data: { isActive: true },
      });
    }
  });

  it('should reject an invalid account status', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${viewerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: 'false' })
      .expect(400);
  });

  it('should prevent VIEWER from changing account status', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${adminId}/status`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ isActive: false })
      .expect(403);
  });

  it('should prevent ADMIN from deactivating their own account', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/users/${adminId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false })
      .expect(403);
  });
    it('should preserve an active administrator during concurrent deactivation', async () => {
    try {
      await prisma.user.update({
        where: { id: viewerId },
        data: {
          role: UserRole.ADMIN,
          isActive: true,
        },
      });

      const responses = await Promise.all([
        request(app.getHttpServer())
          .patch(`/api/v1/users/${viewerId}/status`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ isActive: false }),

        request(app.getHttpServer())
          .patch(`/api/v1/users/${adminId}/status`)
          .set('Authorization', `Bearer ${viewerToken}`)
          .send({ isActive: false }),
      ]);

      const successful = responses.filter(
        (response) => response.status === 200,
      );

      const rejected = responses.filter(
        (response) =>
          [401, 403, 409].includes(response.status),
      );

      expect(successful).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      const activeAdmins = await prisma.user.count({
        where: {
          id: {
            in: [adminId, viewerId],
          },
          role: UserRole.ADMIN,
          isActive: true,
        },
      });

      expect(activeAdmins).toBe(1);
    } finally {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: adminId },
          data: {
            role: UserRole.ADMIN,
            isActive: true,
          },
        }),
        prisma.user.update({
          where: { id: viewerId },
          data: {
            role: UserRole.VIEWER,
            isActive: true,
          },
        }),
      ]);
    }
  });
});