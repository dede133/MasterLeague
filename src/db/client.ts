import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export function createDatabase(connectionString: string) {
  const url = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(url.protocol))
    throw new Error('A PostgreSQL URL is required');
  const pool = new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5000,
  });
  const db = drizzle(pool, { schema });
  return { db, pool };
}
export type Database = ReturnType<typeof createDatabase>['db'];

const globalDatabase = globalThis as typeof globalThis & {
  footballDatabase?: ReturnType<typeof createDatabase>;
};
export function getDatabase(): Database {
  if (!process.env.DATABASE_URL)
    throw new Error('DATABASE_URL is not configured');
  globalDatabase.footballDatabase ??= createDatabase(process.env.DATABASE_URL);
  return globalDatabase.footballDatabase.db;
}
