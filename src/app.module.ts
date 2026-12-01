
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { HttpRequestMiddleware } from './common/logging/http-request.middleware';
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

import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { HistoryModule } from './modules/history/history.module';
import { HeritageModule } from './modules/heritage/heritage.module';
import { LandmarksModule } from './modules/landmarks/landmarks.module';
import { GeographyModule } from './modules/geography/geography.module';
import { AgricultureModule } from './modules/agriculture/agriculture.module';
import { EconomyModule } from './modules/economy/economy.module';
import { FacilitiesModule } from './modules/facilities/facilities.module';
import { AuditModule } from './modules/audit/audit.module';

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

        JWT_SECRET: Joi.string()
  .min(32)
  .pattern(/^(?!REPLACE_).+$/)
  .required(),

JWT_ISSUER: Joi.string()
  .min(1)
  .default('qaryati-auth'),

JWT_AUDIENCE: Joi.string()
  .min(1)
  .default('qaryati-api'),
      }),
    }),

    PrismaModule,
    AccessModule,
    AuthModule,
    UsersModule,
    VillagesModule,
    SourcesModule,
    PopulationsModule,
    HistoryModule,
    HeritageModule,
    LandmarksModule,
    GeographyModule,
    AgricultureModule,
    EconomyModule,
    FacilitiesModule,
    AuditModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(HttpRequestMiddleware).forRoutes('{*path}');
  }
}
