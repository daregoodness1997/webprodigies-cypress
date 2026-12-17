import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as dotenv from 'dotenv';
import * as schema from '../../../migrations/schema';

dotenv.config({ path: '.env' });

type Database = PostgresJsDatabase<typeof schema>;

let client: ReturnType<typeof postgres> | undefined;
let database: Database | undefined;

const getDatabaseUrl = () => {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL_NON_POOLING,
  ];

  for (const databaseUrl of candidates) {
    if (!databaseUrl) continue;

    try {
      const url = new URL(databaseUrl);

      if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
        continue;
      }

      return databaseUrl;
    } catch {
      // Skip malformed values (for example an old misconfigured DATABASE_URL).
    }
  }

  throw new Error(
    'A valid PostgreSQL connection string is required. Set DATABASE_URL or POSTGRES_URL.'
  );
};

const getDatabase = (): Database => {
  if (!database) {
    client = postgres(getDatabaseUrl(), { max: 1 });
    database = drizzle(client, { schema });
  }

  return database;
};

// Initialize the database lazily so builds do not need DATABASE_URL at module load.
const db = new Proxy({} as Database, {
  get(_target, property, receiver) {
    const instance = getDatabase();
    const value = Reflect.get(instance, property, receiver);

    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

export default db;
