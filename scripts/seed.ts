import { createDatabase } from '../src/db/client';
import { seedDatabase } from '../src/db/seed';
import { reportDatabaseError } from './database-error';

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const { db, pool } = createDatabase(process.env.DATABASE_URL);
  try {
    const data = await seedDatabase(db);
    console.log(
      `Seed sintético disponible: ${data.organizations.length} organizaciones, ${data.seasons.length} temporadas, ${data.competitions.length} competiciones. Sin datos reales.`,
    );
  } finally {
    await pool.end();
  }
}
main().catch((error: unknown) => reportDatabaseError('Seed fallido', error));
