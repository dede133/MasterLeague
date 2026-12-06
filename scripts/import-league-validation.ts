import { loadEnvFile } from 'node:process';
import { createDatabase } from '../src/db/client';
import { createLeagueValidation } from '../src/adapters/league-validation-synthetic';
import { applyImport } from '../src/modules/imports/engine';

async function main() {
  const mode = process.argv[2] ?? 'initial';
  if (mode !== 'initial' && mode !== 'update') {
    throw new Error('Usage: npm run demo:league-validation [initial|update]');
  }
  loadEnvFile('.env');
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required in .env');
  const { db, pool } = createDatabase(databaseUrl);
  try {
    const result = await applyImport(
      db,
      createLeagueValidation(mode === 'update'),
    );
    console.log(JSON.stringify(result, null, 2));
    if ('errors' in result && result.errors.length > 0) process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Import failed');
  process.exitCode = 1;
});
