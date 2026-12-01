
import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { JwtAccessGuard } from '../src/common/auth/jwt-access.guard';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Villages API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const runId = randomUUID().slice(0, 8);
  const governorate = `محافظة اختبار ${runId}`;
  const villageName = `قرية اختبار ${runId}`;

  const editorToken = 'Bearer test-editor';
  const adminToken = 'Bearer test-admin';
  const viewerToken = 'Bearer test-viewer';
  const actorId = randomUUID();

  let villageId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideGuard(JwtAccessGuard)
        .useValue({
          canActivate(context: ExecutionContext): boolean {
            const req = context.switchToHttp().getRequest<{
              headers: { authorization?: string };
              actor?: { id: string; role: UserRole };
            }>();

            const roles: Record<string, UserRole> = {
              [adminToken]: UserRole.ADMIN,
              [editorToken]: UserRole.EDITOR,
              [viewerToken]: UserRole.VIEWER,
            };

            const token = req.headers.authorization;
            const role = token ? roles[token] : undefined;

            if (!role) {
              throw new UnauthorizedException(
                'A valid Bearer token is required',
              );
            }

            req.actor = {
              id: actorId,
              role,
            };

            return true;
          },
        })
        .compile();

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

    await prisma.user.create({
      data: { id: actorId, email: `village-test-${runId}@example.test`, passwordHash: 'unused', role: UserRole.EDITOR },
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: villageName,
        nameEn: 'Test Village',
        governorate,
      })
      .expect(201);

    villageId = response.body.id;
  });

  afterAll(async () => {
    try {
      if (prisma) {
        await prisma.auditLog.deleteMany({ where: { actorId } });
        await prisma.user.deleteMany({ where: { id: actorId } });
        const testGovernorate =
          await prisma.governorate.findFirst({
            where: { nameAr: governorate },
          });

        if (testGovernorate) {
          await prisma.$transaction(async (tx) => {
            const villages = await tx.village.findMany({
              where: {
                governorateId: testGovernorate.id,
              },
              select: { id: true },
            });

            const ids = villages.map((village) => village.id);

            await tx.villageAlias.deleteMany({
              where: {
                villageId: { in: ids },
              },
            });

            await tx.village.deleteMany({
              where: {
                id: { in: ids },
              },
            });

            await tx.governorate.delete({
              where: { id: testGovernorate.id },
            });
          });
        }
      }
    } finally {
      if (app) {
        await app.close();
      }
    }
  });

  // CREATE

  it('POST should create a village', async () => {
    const name = `قرية جديدة ${runId}`;

    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: name,
        nameEn: 'New Test Village',
        governorate,
      })
      .expect(201);

    expect(response.body.id).toBeDefined();
    expect(response.body.nameAr).toBe(name);
    expect(response.body.governorate).toBe(governorate);
  });

  it('POST should reject invalid data', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: 123,
        governorate,
      })
      .expect(400);
  });

  // READ

  it('GET should return all villages', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/villages')
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);

    expect(
      response.body.some(
        (village: { id: string }) =>
          village.id === villageId,
      ),
    ).toBe(true);
  });

  it('GET should search villages', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/villages')
      .query({ search: villageName })
      .expect(200);

    expect(
      response.body.some(
        (village: { id: string }) =>
          village.id === villageId,
      ),
    ).toBe(true);
  });

  it('GET should return one village', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/villages/${villageId}`)
      .expect(200);

    expect(response.body.id).toBe(villageId);
  });

  // UPDATE

  it('PATCH should update a village', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/villages/${villageId}`)
      .set('Authorization', editorToken)
      .send({
        nameEn: 'Updated Test Village',
      })
      .expect(200);

    expect(response.body.nameEn).toBe(
      'Updated Test Village',
    );
  });

  // DELETE

  it('DELETE should remove a village', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: `قرية للحذف ${runId}`,
        governorate,
      })
      .expect(201);

    const id = response.body.id;

    await request(app.getHttpServer())
      .delete(`/api/v1/villages/${id}`)
      .set('Authorization', adminToken)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/villages/${id}`)
      .expect(404);
  });

  // VALIDATION

  it('should return structured 400 validation error', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: 123,
        governorate,
      })
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(response.body.error).toBe('BadRequest');
    expect(response.body.path).toBe('/api/v1/villages');
    expect(response.body.timestamp).toBeDefined();

    expect(response.body.message).toContain(
      'nameAr must be a string',
    );
  });

  it('should return structured 404 error', async () => {
    const response = await request(app.getHttpServer())
      .get(
        '/api/v1/villages/00000000-0000-4000-8000-000000000001',
      )
      .expect(404);

    expect(response.body.statusCode).toBe(404);
    expect(response.body.error).toBe('NotFound');
    expect(response.body.message).toBe('Village not found');
    expect(response.body.timestamp).toBeDefined();
  });

  // SEARCH BY ALIASES

  it('GET should search alternative and historical names', async () => {
    const name = `قرية الأسماء ${runId}`;
    const historicalName = `Historical-${runId}`;

    await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: name,
        governorate,
        alternativeNames: [`Alternative-${runId}`],
        historicalNames: [historicalName],
      })
      .expect(201);

    const response = await request(app.getHttpServer())
      .get('/api/v1/villages')
      .query({ search: historicalName })
      .expect(200);

    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ nameAr: name }),
      ]),
    );
  });

  // FILTER

  it('GET should filter villages by governorate', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/villages')
      .query({ governorate })
      .expect(200);

    expect(response.body.length).toBeGreaterThan(0);

    expect(
      response.body.every(
        (village: { governorate: string }) =>
          village.governorate === governorate,
      ),
    ).toBe(true);
  });

  // PAGINATION

  it('GET should paginate villages', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/villages')
      .query({
        governorate,
        page: 1,
        limit: 2,
      })
      .expect(200);

    expect(response.body.data).toBeDefined();
    expect(response.body.data.length).toBeLessThanOrEqual(2);
    expect(response.body.meta.page).toBe(1);
    expect(response.body.meta.limit).toBe(2);
  });

  // SORTING

  it('GET should sort villages', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/villages')
      .query({
        governorate,
        sort: 'asc',
        page: 1,
        limit: 100,
      })
      .expect(200);

    const names = response.body.data.map(
      (village: { nameAr: string }) => village.nameAr,
    );

    expect(names).toEqual(
      [...names].sort((a, b) =>
        a.localeCompare(b, 'ar'),
      ),
    );
  });

  // TRIMMING

  it('POST should reject whitespace-only village names', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: '   ',
        governorate,
      })
      .expect(400);

    expect(response.body.statusCode).toBe(400);
  });

  it('POST should trim village names', async () => {
    const name = `قرية المسافات ${runId}`;

    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: `  ${name}  `,
        governorate: `  ${governorate}  `,
      })
      .expect(201);

    expect(response.body.nameAr).toBe(name);
    expect(response.body.governorate).toBe(governorate);
  });

  // DUPLICATES

  it('POST should reject duplicate villages', async () => {
    const village = {
      nameAr: `قرية مكررة ${runId}`,
      governorate,
    };

    await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send(village)
      .expect(201);

    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: `  ${village.nameAr}  `,
        governorate,
      })
      .expect(409);

    expect(response.body.statusCode).toBe(409);
    expect(response.body.message).toBe(
      'Village already exists in this governorate',
    );
  });

  it('PATCH should reject duplicate village names', async () => {
    const firstName = `قرية أولى ${runId}`;
    const secondName = `قرية ثانية ${runId}`;

    await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: firstName,
        governorate,
      })
      .expect(201);

    const second = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', editorToken)
      .send({
        nameAr: secondName,
        governorate,
      })
      .expect(201);

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/villages/${second.body.id}`)
      .set('Authorization', editorToken)
      .send({
        nameAr: firstName,
      })
      .expect(409);

    expect(response.body.statusCode).toBe(409);
    expect(response.body.message).toBe(
      'Village already exists in this governorate',
    );

    const unchanged = await request(app.getHttpServer())
      .get(`/api/v1/villages/${second.body.id}`)
      .expect(200);

    expect(unchanged.body.nameAr).toBe(secondName);
  });

  // AUTHENTICATION

  it('POST without JWT should return 401', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .send({
        nameAr: `قرية غير مصرح بها ${runId}`,
        governorate,
      })
      .expect(401);

    expect(response.body.statusCode).toBe(401);
  });

  // AUTHORIZATION

  it('VIEWER should not create villages', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .set('Authorization', viewerToken)
      .send({
        nameAr: `قرية المشاهد ${runId}`,
        governorate,
      })
      .expect(403);

    expect(response.body.statusCode).toBe(403);
  });

  it('EDITOR should not delete villages', async () => {
    const response = await request(app.getHttpServer())
      .delete(`/api/v1/villages/${villageId}`)
      .set('Authorization', editorToken)
      .expect(403);

    expect(response.body.statusCode).toBe(403);
  });
});
