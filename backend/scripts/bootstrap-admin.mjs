import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  throw new Error('DATABASE_URL must be set before bootstrapping an Admin account.');
}

const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD?.trim();
const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Administrator';

if (!email || !password) {
  throw new Error(
    'Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD to create an initial Admin account.',
  );
}
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('BOOTSTRAP_ADMIN_EMAIL must be a valid email address.');
}
if (password.length < 8) {
  throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

try {
  await prisma.department.upsert({
    where: { departmentName: 'General' },
    update: {},
    create: { departmentName: 'General' },
  });

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== 'Admin') {
      throw new Error(
        `${email} already exists with role ${existing.role}; refusing to overwrite role.`,
      );
    }
    console.log(`Admin account ${email} already exists; nothing to do.`);
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: 'Admin',
        status: 'Active',
      },
    });
    console.log(`Created Admin account: ${email}`);
  }
} finally {
  await prisma.$disconnect();
}
