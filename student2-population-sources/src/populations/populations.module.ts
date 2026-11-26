import { Module } from '@nestjs/common';
import { AccessModule } from '../common/auth/access.module';
import { PopulationsController } from './populations.controller';
import { PopulationsService } from './populations.service';

@Module({ imports: [AccessModule], controllers: [PopulationsController], providers: [PopulationsService] })
export class PopulationsModule {}
