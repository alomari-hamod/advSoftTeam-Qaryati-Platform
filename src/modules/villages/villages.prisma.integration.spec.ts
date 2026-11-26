
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { VillagesPrismaService } from './villages.prisma.service';

const runIntegration = process.env.RUN_DB_INTEGRATION === '1';

(runIntegration ? describe : describe.skip)(
  'VillagesPrismaService PostgreSQL Integration',
  () => {
    const prisma = new PrismaService();
    const service = new VillagesPrismaService(prisma);

    const testId = randomUUID();
    const nameAr = `قرية اختبار ${testId.slice(0, 8)}`;
    const governorate = `محافظة اختبار ${testId.slice(0, 8)}`;

    let villageId: string | undefined;

    beforeAll(async () => {
      await prisma.$connect();
    });

    afterAll(async () => {
      // Clean up the test data, even if an assertion fails
      try {
        if (villageId) {
          await prisma.villageAlias.deleteMany({
            where: { villageId },
          });

          await prisma.village.deleteMany({
            where: { id: villageId },
          });
        }

        await prisma.governorate.deleteMany({
          where: { nameAr: governorate },
        });
      } finally {
        await prisma.$disconnect();
      }
    });

    it('should create, read, search, update and delete a village', async () => {
      // CREATE
      const created = await service.create({
        nameAr,
        nameEn: 'Integration Village',
        governorate,
        alternativeNames: ['Integration Alias'],
        historicalNames: ['Old Integration Village'],
      });

      villageId = created.id;
      expect(created.id).toBeDefined();
      expect(created.governorate).toBe(governorate);

      // READ
      const found = await service.findOne(villageId);
      expect(found.nameAr).toBe(nameAr);
      expect(found.alternativeNames).toContain('Integration Alias');

      // SEARCH
      const results = await service.findAll('Integration Alias');
      expect(Array.isArray(results)).toBe(true);

      if (Array.isArray(results)) {
        expect(results.some(village => village.id === villageId))
          .toBe(true);
      }

      // UPDATE
      const updated = await service.update(villageId, {
        nameEn: 'Updated Integration Village',
      });

      expect(updated.nameEn).toBe('Updated Integration Village');

      // DELETE
      const deleted = await service.remove(villageId);
      expect(deleted.message).toBe('Village deleted successfully');
      villageId = undefined;

      console.log('PostgreSQL Village Service Integration: PASS');
    });
  },
);
