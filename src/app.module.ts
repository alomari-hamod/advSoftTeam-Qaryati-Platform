import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { VillagesModule } from './modules/villages/villages.module';

import { ConfigModule } from '@nestjs/config';
import * as Joi from 'joi';
import { AgricultureModule } from './modules/agriculture/agriculture.module';
import { EconomyModule } from './modules/economy/economy.module';
import { FacilitiesModule } from './modules/facilities/facilities.module';
import { GeographyModule } from './modules/geography/geography.module';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'qaryati-backend',
    }),
EconomyModule,
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'test', 'production')
          .default('development'),

        PORT: Joi.number()
          .port()
          .default(3000),
      }),
    }),
    VillagesModule,
    VillagesModule,
AgricultureModule,
FacilitiesModule,
GeographyModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
