import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { VillagesPrismaService } from '../src/modules/villages/villages.prisma.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Transactional audit and HTTP correlation', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let viewerToken: string;
  let adminId: string;
  let viewerId: string;
  let viewerRegistrationRequestId: string;
  const runId = randomUUID();
  const password = randomUUID();
  const governorate = `Audit governorate ${runId}`;
  let villageId: string | undefined;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication({ logger: false });
    prisma = module.get(PrismaService);
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    const register = (email: string) =>
      request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password })
        .expect(201);
    const login = (email: string) =>
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);
    const adminEmail = `admin-${runId}@example.test`;
    const viewerEmail = `viewer-${runId}@example.test`;
    const admin = await register(adminEmail);
    const viewer = await register(viewerEmail);
    adminId = admin.body.id;
    viewerId = viewer.body.id;
    viewerRegistrationRequestId = viewer.get('x-request-id') ?? '';
    await prisma.user.update({
      where: { id: adminId },
      data: { role: UserRole.ADMIN },
    });
    adminToken = (await login(adminEmail)).body.accessToken;
    viewerToken = (await login(viewerEmail)).body.accessToken;
  }, 20000);

  afterAll(async () => {
    try {
      if (!prisma) return;
      const userIds = [adminId, viewerId].filter(Boolean);
      if (userIds.length)
        await prisma.auditLog.deleteMany({
          where: { actorId: { in: userIds } },
        });
      if (villageId) {
        await prisma.villageAlias.deleteMany({ where: { villageId } });
        await prisma.village.deleteMany({ where: { id: villageId } });
      }
      await prisma.governorate.deleteMany({ where: { nameAr: governorate } });
      if (userIds.length)
        await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    } finally {
      await app?.close();
    }
  });

  it('restricts audit retrieval to admins and validates paginated requests', async () => {
    const server = app.getHttpServer();
    const anonymous = await request(server)
      .get('/api/v1/audit-logs')
      .expect(401);
    expect(anonymous.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
    await request(server)
      .get('/api/v1/audit-logs')
      .auth(viewerToken, { type: 'bearer' })
      .expect(403);
    await request(server)
      .get('/api/v1/audit-logs?limit=101')
      .auth(adminToken, { type: 'bearer' })
      .expect(400);
    const result = await request(server)
      .get('/api/v1/audit-logs?page=1&limit=1')
      .auth(adminToken, { type: 'bearer' })
      .expect(200);
    expect(result.body.data).toHaveLength(1);
    expect(result.body.meta).toMatchObject({ page: 1, limit: 1 });
    expect(result.body.meta.total).toBeGreaterThanOrEqual(2);
  });

  it('records village create, update and delete with actor and snapshots', async () => {
    const server = app.getHttpServer();
    const payload = {
      nameAr: `Audit village ${runId}`,
      governorate,
      alternativeNames: ['Original alias'],
    };
    const created = await request(server)
      .post('/api/v1/villages')
      .auth(adminToken, { type: 'bearer' })
      .set('X-Request-Id', 'untrusted')
      .send(payload)
      .expect(201);
    villageId = created.body.id;
    await request(server)
      .post('/api/v1/villages')
      .auth(adminToken, { type: 'bearer' })
      .send(payload)
      .expect(409);
    const id: string = created.body.id;
    const updated = await request(server)
      .patch(`/api/v1/villages/${id}`)
      .auth(adminToken, { type: 'bearer' })
      .send({ alternativeNames: ['Updated alias'] })
      .expect(200);
    const deleted = await request(server)
      .delete(`/api/v1/villages/${id}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(200);
    const logs = await prisma.auditLog.findMany({
      where: { entityId: id, entityType: 'Village' },
    });
    const createId = created.get('x-request-id');
    expect(createId).toMatch(/^[0-9a-f-]{36}$/);
    expect(logs).toHaveLength(3);
    expect(logs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'CREATE',
          actorId: adminId,
          requestId: createId,
          before: null,
          after: created.body,
          createdAt: expect.any(Date),
        }),
        expect.objectContaining({
          action: 'UPDATE',
          actorId: adminId,
          requestId: updated.get('x-request-id'),
          before: created.body,
          after: updated.body,
        }),
        expect.objectContaining({
          action: 'DELETE',
          actorId: adminId,
          requestId: deleted.get('x-request-id'),
          before: updated.body,
          after: null,
        }),
      ]),
    );
  });

  it('records registration and account changes with only role and status snapshots', async () => {
    const server = app.getHttpServer();
    const role = await request(server)
      .patch(`/api/v1/users/${viewerId}/role`)
      .auth(adminToken, { type: 'bearer' })
      .send({ role: UserRole.EDITOR })
      .expect(200);
    const status = await request(server)
      .patch(`/api/v1/users/${viewerId}/status`)
      .auth(adminToken, { type: 'bearer' })
      .send({ isActive: false })
      .expect(200);
    const logs = await prisma.auditLog.findMany({
      where: { entityId: viewerId, entityType: 'User' },
    });
    const viewer = { role: UserRole.VIEWER, isActive: true };
    const editor = { role: UserRole.EDITOR, isActive: true };
    expect(logs).toHaveLength(3);
    expect(logs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'CREATE',
          actorId: viewerId,
          requestId: viewerRegistrationRequestId,
          before: null,
          after: viewer,
        }),
        expect.objectContaining({
          action: 'UPDATE',
          actorId: adminId,
          requestId: role.get('x-request-id'),
          before: viewer,
          after: editor,
        }),
        expect.objectContaining({
          action: 'UPDATE',
          actorId: adminId,
          requestId: status.get('x-request-id'),
          before: editor,
          after: { ...editor, isActive: false },
        }),
      ]),
    );
  });

  it('rolls back village and governorate writes when the audit insert fails', async () => {
    const service = app.get(VillagesPrismaService);
    const nameAr = `Failed village ${runId}`;
    const newGovernorate = `Failed governorate ${runId}`;
    await expect(
      service.create({ nameAr, governorate: newGovernorate }, randomUUID()),
    ).rejects.toMatchObject({ code: 'P2003' });
    expect(await prisma.village.count({ where: { nameAr } })).toBe(0);
    expect(
      await prisma.governorate.count({ where: { nameAr: newGovernorate } }),
    ).toBe(0);
  });
});
