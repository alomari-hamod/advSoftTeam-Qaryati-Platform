import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';


describe('Villages API (e2e)', () => {
  let app: INestApplication;
  let villageId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

    app = moduleFixture.createNestApplication();

    // Match our main.ts configuration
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST should create a village', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/villages')
      .send({
        nameAr: 'سبسطية',
        nameEn: 'Sebastia',
        governorate: 'نابلس',
      })
      .expect(201);

    villageId = response.body.id;

    expect(villageId).toBeDefined();
    expect(response.body.nameAr).toBe('سبسطية');
  });

  it('POST should reject invalid data', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/villages')
      .send({
        nameAr: 123,
        governorate: 'نابلس',
      })
      .expect(400);
  });

  it('GET should return all villages', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/villages')
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
  });

  it('GET should search villages', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/villages')
      .query({ search: 'سبسطية' })
      .expect(200);

    expect(response.body.length).toBeGreaterThan(0);
  });

  it('GET should return one village', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/villages/${villageId}`)
      .expect(200);

    expect(response.body.id).toBe(villageId);
  });

  it('PATCH should update a village', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/villages/${villageId}`)
      .send({ nameEn: 'Sebastia Village' })
      .expect(200);

    expect(response.body.nameEn).toBe('Sebastia Village');
  });

  it('DELETE should remove a village', async () => {
    await request(app.getHttpServer())
      .delete(`/api/v1/villages/${villageId}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/villages/${villageId}`)
      .expect(404);
  });








  it('should return structured 400 validation error', async () => {
  const response = await request(app.getHttpServer())
    .post('/api/v1/villages')
    .send({
      nameAr: 123,
      governorate: 'نابلس',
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
  expect(response.body.path).toContain('/api/v1/villages/');
  expect(response.body.timestamp).toBeDefined();
});


});