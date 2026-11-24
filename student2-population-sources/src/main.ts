import 'reflect-metadata';
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpErrorFilter } from './common/errors/http-error.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bodyParser: true });
  app.enableShutdownHooks();
  app.use((req: { headers: Record<string, unknown> }, res: { setHeader: (k: string, v: string) => void }, next: () => void) => {
    const value = req.headers['x-request-id'];
    const id = typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value) ? value : randomUUID();
    req.headers['x-request-id'] = id;
    res.setHeader('x-request-id', id);
    next();
  });
  app.useGlobalFilters(new HttpErrorFilter());
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: errors => new BadRequestException({
      message: errors.flatMap(e => Object.values(e.constraints ?? {})),
    }),
  }));
  if (process.env.NODE_ENV !== 'production') {
    const options = new DocumentBuilder().setTitle('Qaryati Population & Sources API')
      .setDescription('Version 1 of student 2 module. JWT HS256 integration is shared with the auth owner.')
      .setVersion('1.0').addBearerAuth().build();
    SwaggerModule.setup('/api/docs', app, SwaggerModule.createDocument(app, options));
  }
  await app.listen(Number(process.env.PORT || 3000), '0.0.0.0');
}
bootstrap();
