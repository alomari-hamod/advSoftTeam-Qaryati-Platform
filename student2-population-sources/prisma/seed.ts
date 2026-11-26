import 'dotenv/config';
import { PrismaClient, SourceType, VerificationStatus } from '@prisma/client';
const db = new PrismaClient();

async function main() {
  // Deliberately synthetic demo data — never present these figures as real population statistics.
  const governorate = await db.governorate.upsert({
    where: { code: 'DEMO' },
    update: {},
    create: { code: 'DEMO', nameAr: 'محافظة تجريبية', nameEn: 'Demo Governorate' },
  });
  const village = await db.village.upsert({
    where: { slug: 'demo-village' }, update: {},
    create: { slug: 'demo-village', nameAr: 'قرية تجريبية', nameEn: 'Demo Village', governorateId: governorate.id },
  });
  const source = await db.source.upsert({
    where: { referenceCode: 'DEMO-NOT-REAL' }, update: {},
    create: { referenceCode: 'DEMO-NOT-REAL', title: 'Synthetic test source - not real', publisher: 'Qaryati Development Team', type: SourceType.OTHER, citationNote: 'Only for local development and API tests.' },
  });
  const population = await db.populationRecord.upsert({
    where: { villageId_referenceYear_sourceId: { villageId: village.id, referenceYear: 2020, sourceId: source.id } },
    update: {}, create: { villageId: village.id, sourceId: source.id, referenceYear: 2020, population: 1234, status: VerificationStatus.PENDING },
  });
  console.log({ demoVillageId: village.id, demoSourceId: source.id, demoPopulationId: population.id });
}
main().finally(() => db.$disconnect());
