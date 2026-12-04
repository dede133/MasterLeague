import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDatabase } from '../src/db/client';
import { reportDatabaseError } from './database-error';

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const { db, pool } = createDatabase(process.env.DATABASE_URL);
  try {
    await migrate(db, { migrationsFolder: './drizzle' });
    console.log('Migraciones aplicadas.');
  } finally {
    await pool.end();
  }
}
main().catch((error: unknown) =>
  reportDatabaseError('Migración fallida', error),
);
