import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AccessModule } from './common/auth/access.module';
import { SourcesModule } from './sources/sources.module';
import { PopulationsModule } from './populations/populations.module';
import { Controller, Get } from '@nestjs/common';

@Controller('health')
class HealthController { @Get() check() { return { status: 'ok' }; } }

@Module({ imports: [PrismaModule, AccessModule, SourcesModule, PopulationsModule], controllers: [HealthController] })
export class AppModule {}
