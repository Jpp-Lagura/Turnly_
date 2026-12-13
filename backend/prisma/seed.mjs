import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../dist/generated/prisma/client.js';

const requiredEnv = (name) => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be set in backend/.env before seeding.`);
  }
  return value;
};

if (process.env.NODE_ENV === 'production') {
  throw new Error('Demo accounts cannot be seeded in production.');
}
if (process.env.SEED_DEMO_ACCOUNTS !== 'true') {
  throw new Error('Set SEED_DEMO_ACCOUNTS=true to enable local demo seeding.');
}

const databaseUrl = requiredEnv('DATABASE_URL');
if (
  databaseUrl.includes('YOUR_POSTGRES_PASSWORD') ||
  databaseUrl.includes('USER:PASSWORD')
) {
  throw new Error('Replace the placeholder DATABASE_URL in backend/.env before seeding.');
}
const accountDefinitions = [
  {
    key: 'admin',
    emailEnv: 'SEED_ADMIN_EMAIL',
    passwordEnv: 'SEED_ADMIN_PASSWORD',
    name: 'Demo Admin',
    role: 'Admin',
  },
  {
    key: 'student',
    emailEnv: 'SEED_STUDENT_EMAIL',
    passwordEnv: 'SEED_STUDENT_PASSWORD',
    name: 'Demo Student',
    role: 'Student',
  },
  {
    key: 'instructor',
    emailEnv: 'SEED_INSTRUCTOR_EMAIL',
    passwordEnv: 'SEED_INSTRUCTOR_PASSWORD',
    name: 'Demo Instructor',
    role: 'Faculty',
  },
];

const seedTarget = process.env.SEED_TARGET?.trim().toLowerCase();
const selectedDefinitions = seedTarget
  ? accountDefinitions.filter(({ key }) => key === seedTarget)
  : accountDefinitions;
if (seedTarget && selectedDefinitions.length === 0) {
  throw new Error('SEED_TARGET must be admin, student, or instructor.');
}

const accounts = selectedDefinitions.map(({ emailEnv, passwordEnv, ...account }) => ({
  ...account,
  email: requiredEnv(emailEnv).toLowerCase(),
  password: requiredEnv(passwordEnv),
}));

for (const account of accounts) {
  if (account.password.length < 8) {
    throw new Error(`Password for ${account.email} must be at least 8 characters.`);
  }
}

const passwordHashes = await Promise.all(
  accounts.map(({ password }) => bcrypt.hash(password, 10)),
);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

try {
  await prisma.$transaction(async (tx) => {
    const department = await tx.department.upsert({
      where: { departmentName: 'General' },
      update: {},
      create: { departmentName: 'General' },
    });

    for (const [index, account] of accounts.entries()) {
      const existing = await tx.user.findUnique({
        where: { email: account.email },
      });
      if (existing && existing.role !== account.role) {
        throw new Error(
          `${account.email} already exists with role ${existing.role}; refusing to change its role.`,
        );
      }

      const user = await tx.user.upsert({
        where: { email: account.email },
        update: {
          name: account.name,
          passwordHash: passwordHashes[index],
          role: account.role,
          status: 'Active',
        },
        create: {
          email: account.email,
          name: account.name,
          passwordHash: passwordHashes[index],
          role: account.role,
          status: 'Active',
        },
      });

      if (account.role === 'Student') {
        await tx.student.upsert({
          where: { userId: user.userId },
          update: {
            name: account.name,
            studentNumber: 'DEMO-STUDENT-001',
            departmentId: department.departmentId,
          },
          create: {
            userId: user.userId,
            name: account.name,
            studentNumber: 'DEMO-STUDENT-001',
            departmentId: department.departmentId,
          },
        });
      } else if (account.role === 'Faculty') {
        await tx.faculty.upsert({
          where: { userId: user.userId },
          update: {
            name: account.name,
            departmentId: department.departmentId,
          },
          create: {
            userId: user.userId,
            name: account.name,
            departmentId: department.departmentId,
          },
        });
      }
    }
  });

  console.log(`Seeded demo accounts: ${accounts.map(({ email }) => email).join(', ')}`);
} finally {
  await prisma.$disconnect();
}