const { spawn, spawnSync } = require('node:child_process');
const { randomUUID, randomBytes } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { setTimeout: delay } = require('node:timers/promises');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

async function main() {
  const label = process.argv[2];
  if (!['before', 'after'].includes(label) && !/^final-[1-9]\d*$/.test(label ?? ''))
    throw new Error('Expected before, after, or final-<run number>');
  const url = new URL(process.env.DATABASE_URL);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('Controlled benchmarks require local PostgreSQL');
  }
  url.searchParams.set('schema', `perf_${randomUUID().replaceAll('-', '')}`);
  const env = {
    ...process.env,
    DATABASE_URL: url.href,
    JWT_SECRET: randomBytes(48).toString('hex'),
    NODE_ENV: 'production',
    PORT: '31057',
  };
  const origin = `http://127.0.0.1:${env.PORT}`;
  if (
    await fetch(origin).then(
      () => true,
      () => false,
    )
  ) {
    throw new Error('Benchmark port is already in use');
  }
  const migrate = spawnSync(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
    { env },
  );
  if (migrate.status !== 0) throw new Error('Isolated migration failed');
  const db = new PrismaClient({ datasourceUrl: url.href });
  const email = 'benchmark@example.test';
  const password = randomBytes(24).toString('hex');
  try {
    const governorate = await db.governorate.create({
      data: { nameAr: 'Nablus', code: 'NBL' },
    });
    await db.village.createMany({
      data: Array.from({ length: 791 }, (_, index) => ({
        slug: `benchmark-${index}`,
        nameAr: `Perf-${index}`,
        nameEn: `Perf-${index}`,
        governorateId: governorate.id,
        createdAt: new Date(index * 1000),
      })),
    });
    await db.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 12),
        role: 'ADMIN',
      },
    });
    const plan = await db.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
      SELECT v.id FROM "Village" v
      WHERE v."nameAr" ILIKE ${'%Perf-%'} OR v."nameEn" ILIKE ${'%Perf-%'}
         OR EXISTS (SELECT 1 FROM "VillageAlias" a
                    WHERE a."villageId" = v.id AND a.kind IN ('ALTERNATIVE', 'HISTORICAL')
                      AND a.name ILIKE ${'%Perf-%'})
      ORDER BY v."createdAt" LIMIT 20`;
    writeFileSync(
      `performance/controlled-${label}-plan.json`,
      JSON.stringify(plan, null, 2) + '\n',
      { flag: 'wx' },
    );
  } finally {
    await db.$disconnect();
  }

  const server = spawn(process.execPath, ['dist/main.js'], {
    env,
    stdio: 'ignore',
    windowsHide: true,
  });
  try {
    let ready = false;
    for (
      let attempt = 0;
      attempt < 100 && server.exitCode === null;
      attempt++
    ) {
      ready = await fetch(`${origin}/api/v1/villages?limit=20`).then(
        (response) => response.ok,
        () => false,
      );
      if (ready) break;
      await delay(100);
    }
    if (!ready) throw new Error('Benchmark API failed to start');
    const login = await fetch(`${origin}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!login.ok) throw new Error(`Benchmark login failed (${login.status})`);
    const { accessToken } = await login.json();
    for (const [workload, vus] of [
      ['read', 5],
      ['read', 25],
      ['read', 50],
      ['read', 100],
      ['write', 5],
    ]) {
      const script = readFileSync(
        `performance/${workload}-test.js`,
        'utf8',
      ).replaceAll('http://localhost:3000', origin);
      const run = spawnSync(
        'k6',
        ['run', '--quiet', '--no-color', '--vus', String(vus), '-'],
        {
          input: script,
          env: { ...process.env, ACCESS_TOKEN: accessToken },
          encoding: 'utf8',
        },
      );
      const output = `performance/controlled-${label}-${workload}-${vus}vu.txt`;
      writeFileSync(output, (run.stdout ?? '') + (run.stderr ?? ''), {
        flag: 'wx',
      });
      console.log(output);
      if (run.status !== 0) throw new Error('k6 workload failed');
    }
  } finally {
    server.kill();
  }
}

main().catch((error) => {
  console.error(
    error.code ?? (error.constructor === Error ? error.message : error.name),
  );
  process.exitCode = 1;
});
