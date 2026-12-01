const { PrismaClient, UserRole } = require('@prisma/client');
const bcrypt = require('bcrypt');

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password || email.includes('example.local') || password.startsWith('REPLACE_')) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before running npm run admin:create.');
  }
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must contain at least 12 characters.');
  }

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new Error(`A user with email ${email} already exists. No account was changed.`);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await prisma.user.create({
      data: { email, passwordHash, role: UserRole.ADMIN, isActive: true },
      select: { id: true, email: true, role: true, isActive: true },
    });
    process.stdout.write(`Admin created successfully: ${admin.email} (${admin.id})\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
