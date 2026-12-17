import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const databaseUrl =
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL;

if (!databaseUrl) {
  throw new Error(
    'Missing database URL. Set POSTGRES_URL_NON_POOLING, DATABASE_URL, or POSTGRES_URL.'
  );
}

const client = postgres(databaseUrl, { max: 1 });
const db = drizzle(client);

const run = async () => {
  console.log('🟠 Running migrations...');
  await migrate(db, { migrationsFolder: 'migrations' });
  await client.end({ timeout: 5 });
  console.log('🟢 Migrations complete');
};

run().catch(async (error) => {
  console.error('🔴 Migration failed', error);
  try {
    await client.end({ timeout: 5 });
  } catch {}
  process.exit(1);
});
