const { spawnSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');

const url = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
  throw new Error('Use a local PostgreSQL instance for database tests');
}
const database = `qaryati_test_${randomUUID().replaceAll('-', '')}`;
const maintenanceUrl = url.href;
url.pathname = `/${database}`;
url.searchParams.delete('schema');
const env = {
  ...process.env,
  DATABASE_URL: url.href,
  JWT_SECRET: randomBytes(48).toString('hex'),
  NODE_ENV: 'test',
  RUN_DB_INTEGRATION: '1',
};
const jest = [
  '--experimental-vm-modules',
  'node_modules/jest/bin/jest.js',
  '--runInBand',
];

async function main() {
  const maintenance = new PrismaClient({ datasourceUrl: maintenanceUrl });
  try {
    // PostgreSQL cannot bind an identifier. This name is generated locally from a UUID.
    await maintenance.$executeRawUnsafe(`CREATE DATABASE "${database}"`);
  } finally {
    await maintenance.$disconnect();
  }

  console.log(`Isolated PostgreSQL database: ${database}`);
  for (const [name, args] of [
    ['Migrations', ['node_modules/prisma/build/index.js', 'migrate', 'deploy']],
    [
      'Integration',
      [
        ...jest,
        '--runTestsByPath',
        'src/modules/villages/villages.prisma.integration.spec.ts',
      ],
    ],
    ['E2E', [...jest, '--config', 'test/jest-e2e.json']],
  ]) {
    const result = spawnSync(process.execPath, args, { env, stdio: 'inherit' });
    if (result.status !== 0) {
      console.error(`${name} failed`);
      process.exitCode = result.status ?? 1;
      return;
    }
  }
}

main().catch((error) => {
  console.error(
    `Could not provision the isolated database (${error.meta?.code ?? error.code ?? error.name})`,
  );
  process.exitCode = 1;
});
