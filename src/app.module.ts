
import { Module } from '@nestjs/common';
import { SourcesModule } from './sources/sources.module';
import { PopulationsModule } from './populations/populations.module';
import { createObserveModule } from '@nestjs/observe';
import { ConfigModule } from '@nestjs/config';
import * as Joi from 'joi';
import { AccessModule } from './common/auth/access.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { VillagesModule } from './modules/villages/villages.module';
import { PrismaModule } from './prisma/prisma.module';

export const { ObserveModule, ObserveInstrument } =
  createObserveModule();

@Module({
  imports: [
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret:
        process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'qaryati-backend',
    }),

    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'test', 'production')
          .default('development'),

        PORT: Joi.number()
          .port()
          .default(3000),

        DATABASE_URL: Joi.string().uri().required(),
      }),
    }),

    PrismaModule,
    AccessModule,
    VillagesModule,
    SourcesModule,
    PopulationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
