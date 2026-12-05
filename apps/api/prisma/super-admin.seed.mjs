/* global process, console */
import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';
import { hash, argon2id } from 'argon2';
import { PrismaClient } from '../dist/generated/prisma/client.js';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL environment variable is required');
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.$connect();

  // Never create another Super Admin if one already exists.
  const existingAdmin = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
    select: { id: true, email: true },
  });

  if (existingAdmin) {
    console.log(
      `Super Admin already exists (${existingAdmin.email}). No changes made.`,
    );
    return;
  }

  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are required',
    );
  }

  if (password.length < 12) {
    throw new Error('Super Admin password must be at least 12 characters');
  }

  // Do not convert an existing normal account into a Super Admin.
  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true },
  });

  if (existingUser) {
    throw new Error(
      'The configured email already belongs to an existing non-Super-Admin account. Seed aborted.',
    );
  }

  const passwordHash = await hash(password, {
    type: argon2id,
  });

  const admin = await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
    },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
    },
  });

  console.log('Super Admin created successfully:');
  console.log(admin);
}

try {
  await main();
} catch (error) {
  console.error('Super Admin seed failed:', error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
