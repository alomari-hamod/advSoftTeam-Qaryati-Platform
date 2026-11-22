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







it('GET should search alternative and historical names', async () => {
  await request(app.getHttpServer())
    .post('/api/v1/villages')
    .send({
      nameAr: 'بيت دجن',
      governorate: 'نابلس',
      alternativeNames: ['Beit Dajan'],
      historicalNames: ['Bayt Dajan'],
    })
    .expect(201);

  const response = await request(app.getHttpServer())
    .get('/api/v1/villages')
    .query({ search: 'Bayt Dajan' })
    .expect(200);

  expect(response.body).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ nameAr: 'بيت دجن' }),
    ]),
  );
});

it('GET should filter villages by governorate', async () => {
  const response = await request(app.getHttpServer())
    .get('/api/v1/villages')
    .query({ governorate: 'نابلس' })
    .expect(200);

  expect(response.body.length).toBeGreaterThan(0);
  expect(
    response.body.every(
      (village: { governorate: string }) =>
        village.governorate === 'نابلس',
    ),
  ).toBe(true);
});

it('GET should paginate villages', async () => {
  const response = await request(app.getHttpServer())
    .get('/api/v1/villages')
    .query({ page: 1, limit: 2 })
    .expect(200);

  expect(response.body.data).toBeDefined();
  expect(response.body.data.length).toBeLessThanOrEqual(2);
  expect(response.body.meta.page).toBe(1);
  expect(response.body.meta.limit).toBe(2);
});

it('GET should sort villages', async () => {
  const response = await request(app.getHttpServer())
    .get('/api/v1/villages')
    .query({ sort: 'asc', page: 1, limit: 100 })
    .expect(200);

  const names = response.body.data.map(
    (village: { nameAr: string }) => village.nameAr,
  );

  expect(names).toEqual(
    [...names].sort((a, b) => a.localeCompare(b, 'ar')),
  );
});






it('POST should reject whitespace-only village names', async () => {
  const response = await request(app.getHttpServer())
    .post('/api/v1/villages')
    .send({
      nameAr: '   ',
      governorate: 'نابلس',
    })
    .expect(400);

  expect(response.body.statusCode).toBe(400);
});

it('POST should trim village names', async () => {
  const response = await request(app.getHttpServer())
    .post('/api/v1/villages')
    .send({
      nameAr: '  عصيرة الشمالية  ',
      governorate: '  نابلس  ',
    })
    .expect(201);

  expect(response.body.nameAr).toBe('عصيرة الشمالية');
  expect(response.body.governorate).toBe('نابلس');
});






it('POST should reject duplicate villages', async () => {
  const village = {
    nameAr: 'دير شرف',
    governorate: 'نابلس',
  };

  await request(app.getHttpServer())
    .post('/api/v1/villages')
    .send(village)
    .expect(201);

  const response = await request(app.getHttpServer())
    .post('/api/v1/villages')
    .send({
      nameAr: '  دير شرف  ',
      governorate: 'نابلس',
    })
    .expect(409);

  expect(response.body.statusCode).toBe(409);
  expect(response.body.message).toBe(
    'Village already exists in this governorate',
  );
});






it('PATCH should reject duplicate village names', async () => {
  const first = await request(app.getHttpServer())
    .post('/api/v1/villages')
    .send({
      nameAr: 'بيت إيبا',
      governorate: 'نابلس',
    })
    .expect(201);

  const second = await request(app.getHttpServer())
    .post('/api/v1/villages')
    .send({
      nameAr: 'زواتا',
      governorate: 'نابلس',
    })
    .expect(201);

  const response = await request(app.getHttpServer())
    .patch(`/api/v1/villages/${second.body.id}`)
    .send({
      nameAr: 'بيت إيبا',
    })
    .expect(409);

  expect(response.body.statusCode).toBe(409);
  expect(response.body.message).toBe(
    'Village already exists in this governorate',
  );

  // Ensure original data was not modified
  const unchanged = await request(app.getHttpServer())
    .get(`/api/v1/villages/${second.body.id}`)
    .expect(200);

  expect(unchanged.body.nameAr).toBe('زواتا');
});


});