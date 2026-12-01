const { PrismaClient, VillageNameKind } = require('@prisma/client');

const db = new PrismaClient({ log: [{ level: 'query', emit: 'event' }] });

async function main() {
  const queries = [];
  db.$on('query', (event) => queries.push(event.query));
  const name = { contains: 'Perf-', mode: 'insensitive' };
  const page = {
    take: 20,
    orderBy: { createdAt: 'asc' },
    where: {
      OR: [
        { nameAr: name },
        { nameEn: name },
        {
          aliases: {
            some: {
              kind: {
                in: [VillageNameKind.ALTERNATIVE, VillageNameKind.HISTORICAL],
              },
              name,
            },
          },
        },
      ],
    },
  };
  const projections = [
    { include: { governorate: true, aliases: true } },
    {
      select: {
        id: true,
        nameAr: true,
        nameEn: true,
        nameOrigin: true,
        governorate: { select: { nameAr: true } },
        aliases: { select: { name: true, kind: true } },
      },
    },
  ];
  const results = await db.$transaction(
    async (tx) => {
      const metrics = [];
      for (const projection of projections) {
        queries.length = 0;
        const rows = await tx.village.findMany({ ...page, ...projection });
        metrics.push({
          rows: rows.length,
          prismaResultJsonBytes: Buffer.byteLength(JSON.stringify(rows)),
          selectQueries: queries.filter((sql) => sql.startsWith('SELECT')),
        });
      }
      return metrics;
    },
    { isolationLevel: 'RepeatableRead' },
  );
  console.log(
    JSON.stringify({ full: results[0], projected: results[1] }, null, 2),
  );
}

main()
  .catch((error) => {
    console.error(error.code ?? error.name);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
