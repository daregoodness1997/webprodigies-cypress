import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as dotenv from 'dotenv';
import * as schema from '../../../migrations/schema';

dotenv.config({ path: '.env' });

type Database = PostgresJsDatabase<typeof schema>;

let client: ReturnType<typeof postgres> | undefined;
let database: Database | undefined;

const getDatabaseUrl = () => {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not set');
  }

  try {
    const url = new URL(databaseUrl);

    if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
      throw new Error('Invalid protocol');
    }
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection string');
  }

  return databaseUrl;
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
