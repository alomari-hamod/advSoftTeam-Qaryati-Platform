import {
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';

import { Test } from '@nestjs/testing';
import { UserRole, AuditAction } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Village Content API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const runId = randomUUID();
  const governorate = `Test Governorate ${runId}`;
  const villageName = `Test Village ${runId}`;
  const password = 'QaryatiTest123!';

  const roles = [
    UserRole.ADMIN,
    UserRole.EDITOR,
    UserRole.REVIEWER,
    UserRole.VIEWER,
  ];

  const emails = roles.map(
    role => `content-${role.toLowerCase()}-${runId}@example.com`,
  );

  const tokens = {} as Record<UserRole, string>;

  let villageId: string;

  jest.setTimeout(60000);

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

    for (const role of roles) {
      const email =
        `content-${role.toLowerCase()}-${runId}@example.com`;

      const registered = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password })
        .expect(201);

      await prisma.user.update({
        where: { id: registered.body.id },
        data: { role },
      });

      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);

      tokens[role] = `Bearer ${login.body.accessToken}`;
    }

    const village = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', tokens.ADMIN)
      .send({
        nameAr: villageName,
        nameEn: villageName,
        governorate,
      })
      .expect(201);

    villageId = village.body.id;
  });

  afterAll(async () => {
    try {
      if (prisma) {
        const users = await prisma.user.findMany({
          where: {
            email: { in: emails },
          },
          select: { id: true },
        });

        const userIds = users.map(user => user.id);

        const testGovernorate =
          await prisma.governorate.findFirst({
            where: { nameAr: governorate },
          });

        await prisma.$transaction(async tx => {
          await tx.auditLog.deleteMany({
            where: {
              actorId: { in: userIds },
            },
          });

          if (testGovernorate) {
            const villages = await tx.village.findMany({
              where: {
                governorateId: testGovernorate.id,
              },
              select: { id: true },
            });

            const ids = villages.map(village => village.id);

            await tx.historicalEvent.deleteMany({
              where: { villageId: { in: ids } },
            });

            await tx.heritageItem.deleteMany({
              where: { villageId: { in: ids } },
            });

            await tx.landmark.deleteMany({
              where: { villageId: { in: ids } },
            });

            await tx.villageAlias.deleteMany({
              where: { villageId: { in: ids } },
            });

            await tx.village.deleteMany({
              where: { id: { in: ids } },
            });

            await tx.governorate.delete({
              where: { id: testGovernorate.id },
            });
          }

          await tx.user.deleteMany({
            where: { id: { in: userIds } },
          });
        });
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  // HISTORICAL OVERVIEW

  describe('Historical Overview', () => {
    const overview = 'Historical overview for testing.';

    it('should allow public access to history', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/villages/${villageId}/history`)
        .expect(200);
    });

    it('should allow EDITOR to update history', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/api/v1/villages/${villageId}/history`)
        .set('Authorization', tokens.EDITOR)
        .send({ historicalOverview: overview })
        .expect(200);

      expect(response.body.historicalOverview).toBe(overview);
    });

    it('should persist the historical overview', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/villages/${villageId}/history`)
        .expect(200);

      expect(response.body.historicalOverview).toBe(overview);
    });

    it('should reject VIEWER updates', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/villages/${villageId}/history`)
        .set('Authorization', tokens.VIEWER)
        .send({ historicalOverview: 'Unauthorized update' })
        .expect(403);
    });

    it('should reject unauthenticated updates', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/villages/${villageId}/history`)
        .send({ historicalOverview: 'Unauthorized update' })
        .expect(401);
    });

    it('should reject invalid overview data', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/villages/${villageId}/history`)
        .set('Authorization', tokens.ADMIN)
        .send({ historicalOverview: 123 })
        .expect(400);
    });

    it('should return 404 for a missing village', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/villages/${randomUUID()}/history`)
        .expect(404);
    });
  });

  // SHARED CRUD TESTS

  const modules = [
    {
      name: 'Historical Events',
      collection: 'historical-events',
      resource: 'historical-events',
      entityType: 'HistoricalEvent',
      payload: {
        title: 'Historical Test Event',
        description: 'Test description',
        eventYear: 1948,
      },
      update: {
        title: 'Updated Historical Event',
      },
      filter: 'year=1948',
    },
    {
      name: 'Heritage',
      collection: 'heritage',
      resource: 'heritage-items',
      entityType: 'HeritageItem',
      payload: {
        name: 'Traditional Embroidery',
        category: 'Traditional Crafts',
        description: 'Test description',
      },
      update: {
        name: 'Updated Traditional Embroidery',
      },
      filter: 'category=Traditional%20Crafts',
    },
    {
      name: 'Landmarks',
      collection: 'landmarks',
      resource: 'landmarks',
      entityType: 'Landmark',
      payload: {
        name: 'Historical Mosque',
        type: 'RELIGIOUS',
        description: 'Test description',
        latitude: 32.2211,
        longitude: 35.2544,
      },
      update: {
        name: 'Updated Historical Mosque',
      },
      filter: 'type=RELIGIOUS',
    },
  ];

  describe.each(modules)('$name', config => {
    let itemId: string;

    const collectionUrl = () =>
      `/api/v1/villages/${villageId}/${config.collection}`;

    const resourceUrl = () =>
      `/api/v1/${config.resource}/${itemId}`;

    it('should allow public listing', async () => {
      const response = await request(app.getHttpServer())
        .get(collectionUrl())
        .expect(200);

      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.meta).toBeDefined();
    });

    it('should reject unauthenticated creation', async () => {
      await request(app.getHttpServer())
        .post(collectionUrl())
        .send(config.payload)
        .expect(401);
    });

    it('should reject VIEWER creation', async () => {
      await request(app.getHttpServer())
        .post(collectionUrl())
        .set('Authorization', tokens.VIEWER)
        .send(config.payload)
        .expect(403);
    });

    it('should reject REVIEWER creation', async () => {
      await request(app.getHttpServer())
        .post(collectionUrl())
        .set('Authorization', tokens.REVIEWER)
        .send(config.payload)
        .expect(403);
    });

    it('should reject invalid creation data', async () => {
      await request(app.getHttpServer())
        .post(collectionUrl())
        .set('Authorization', tokens.ADMIN)
        .send({})
        .expect(400);
    });

    it('should reject a nonexistent source', async () => {
      await request(app.getHttpServer())
        .post(collectionUrl())
        .set('Authorization', tokens.ADMIN)
        .send({
          ...config.payload,
          sourceId: randomUUID(),
        })
        .expect(400);
    });

    it('should allow EDITOR to create an item', async () => {
      const response = await request(app.getHttpServer())
        .post(collectionUrl())
        .set('Authorization', tokens.EDITOR)
        .send(config.payload)
        .expect(201);

      itemId = response.body.id;

      expect(itemId).toBeDefined();
      expect(response.body.villageId).toBe(villageId);
    });

    it('should allow public retrieval by ID', async () => {
      const response = await request(app.getHttpServer())
        .get(resourceUrl())
        .expect(200);

      expect(response.body.id).toBe(itemId);
    });

    it('should support pagination and filtering', async () => {
      const response = await request(app.getHttpServer())
        .get(
          `${collectionUrl()}?page=1&limit=1&${config.filter}`,
        )
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].id).toBe(itemId);
      expect(response.body.meta.page).toBe(1);
      expect(response.body.meta.limit).toBe(1);
    });

    it('should reject invalid pagination', async () => {
      await request(app.getHttpServer())
        .get(`${collectionUrl()}?page=0&limit=101`)
        .expect(400);
    });

    it('should allow EDITOR to update an item', async () => {
      const response = await request(app.getHttpServer())
        .patch(resourceUrl())
        .set('Authorization', tokens.EDITOR)
        .send(config.update)
        .expect(200);

      expect(response.body).toEqual(
        expect.objectContaining(config.update),
      );
    });

    it('should reject VIEWER updates', async () => {
      await request(app.getHttpServer())
        .patch(resourceUrl())
        .set('Authorization', tokens.VIEWER)
        .send(config.update)
        .expect(403);
    });

    it('should reject EDITOR deletion', async () => {
      await request(app.getHttpServer())
        .delete(resourceUrl())
        .set('Authorization', tokens.EDITOR)
        .expect(403);
    });

    it('should record CREATE and UPDATE audit logs', async () => {
      const logs = await prisma.auditLog.findMany({
        where: {
          entityId: itemId,
          entityType: config.entityType,
        },
      });

      expect(logs.map(log => log.action)).toEqual(
        expect.arrayContaining([
          AuditAction.CREATE,
          AuditAction.UPDATE,
        ]),
      );
    });

    it('should allow ADMIN to delete an item', async () => {
      const response = await request(app.getHttpServer())
        .delete(resourceUrl())
        .set('Authorization', tokens.ADMIN)
        .expect(200);

      expect(response.body.deleted).toBe(true);
    });

    it('should return 404 after deletion', async () => {
      await request(app.getHttpServer())
        .get(resourceUrl())
        .expect(404);
    });

    it('should record the deletion audit log', async () => {
      const log = await prisma.auditLog.findFirst({
        where: {
          entityId: itemId,
          entityType: config.entityType,
          action: AuditAction.ARCHIVE,
        },
      });

      expect(log).not.toBeNull();
    });

    it('should return 404 for a nonexistent village', async () => {
      await request(app.getHttpServer())
        .get(
          `/api/v1/villages/${randomUUID()}/${config.collection}`,
        )
        .expect(404);
    });
  });

  // ADDITIONAL VALIDATION

  describe('Historical Event Validation', () => {
    it('should reject future historical years', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/villages/${villageId}/historical-events`)
        .set('Authorization', tokens.ADMIN)
        .send({
          title: 'Future Event',
          eventYear: new Date().getUTCFullYear() + 1,
        })
        .expect(400);
    });
  });

  describe('Landmark Validation', () => {
    const url = () =>
      `/api/v1/villages/${villageId}/landmarks`;

    it('should reject invalid landmark types', async () => {
      await request(app.getHttpServer())
        .post(url())
        .set('Authorization', tokens.ADMIN)
        .send({
          name: 'Invalid Landmark',
          type: 'INVALID_TYPE',
        })
        .expect(400);
    });

    it('should reject invalid latitude', async () => {
      await request(app.getHttpServer())
        .post(url())
        .set('Authorization', tokens.ADMIN)
        .send({
          name: 'Invalid Latitude',
          type: 'OTHER',
          latitude: 100,
          longitude: 35,
        })
        .expect(400);
    });

    it('should reject invalid longitude', async () => {
      await request(app.getHttpServer())
        .post(url())
        .set('Authorization', tokens.ADMIN)
        .send({
          name: 'Invalid Longitude',
          type: 'OTHER',
          latitude: 32,
          longitude: 200,
        })
        .expect(400);
    });

    it('should reject incomplete coordinates', async () => {
      await request(app.getHttpServer())
        .post(url())
        .set('Authorization', tokens.ADMIN)
        .send({
          name: 'Incomplete Coordinates',
          type: 'OTHER',
          latitude: 32,
        })
        .expect(400);
    });

    it('should allow landmarks without coordinates', async () => {
      const response = await request(app.getHttpServer())
        .post(url())
        .set('Authorization', tokens.ADMIN)
        .send({
          name: 'Landmark Without Coordinates',
          type: 'OTHER',
        })
        .expect(201);

      expect(response.body.latitude).toBeNull();
      expect(response.body.longitude).toBeNull();

      await request(app.getHttpServer())
        .delete(`/api/v1/landmarks/${response.body.id}`)
        .set('Authorization', tokens.ADMIN)
        .expect(200);
    });
  });
});