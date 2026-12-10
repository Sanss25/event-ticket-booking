import { execSync } from 'child_process';
import path from 'path';
import { PrismaClient } from '@prisma/client';

const testDbPath = path.resolve(__dirname, '../../prisma/test.db').replace(/\\/g, '/');
export const TEST_DATABASE_URL = `file:${testDbPath}`;

let initialized = false;
let testPrisma: PrismaClient | null = null;

/**
 * Configures test environment variables and ensures the SQLite test database schema is applied.
 */
export function initTestEnv(): void {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  process.env.JWT_SECRET = 'test-jwt-secret-key';
  process.env.JWT_EXPIRES_IN = '1h';

  if (!initialized) {
    execSync('npx prisma migrate deploy', {
      cwd: path.resolve(__dirname, '../..'),
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
      stdio: 'pipe',
    });
    initialized = true;
  }
}

export function getTestPrisma(): PrismaClient {
  initTestEnv();
  if (!testPrisma) {
    testPrisma = new PrismaClient({
      datasources: { db: { url: TEST_DATABASE_URL } },
    });
  }
  return testPrisma;
}

/**
 * Clears all rows across tables in foreign-key order so every test starts isolated.
 */
export async function resetTestDb(): Promise<void> {
  const prisma = getTestPrisma();
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

export async function closeTestDb(): Promise<void> {
  if (testPrisma) {
    await testPrisma.$disconnect();
    testPrisma = null;
  }
}
