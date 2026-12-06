import { randomBytes } from 'node:crypto';
import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { Pool } from 'pg';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDatabase } from '../../src/db/client';
import { seedDatabase } from '../../src/db/seed';
import { createFixtures } from '../../src/db/fixtures';
import {
  createB06Demo,
  createB06OrganizationExample,
} from '../../src/adapters/b06-synthetic';
import { adaptSyntheticFixtures } from '../../src/adapters/local-synthetic';
import { applyImport } from '../../src/modules/imports/engine';
import { importSchema } from '../../src/modules/imports/contract';
import { createLeagueValidation } from '../../src/adapters/league-validation-synthetic';

/** E2E owns an isolated database, including edge cases; the user's working data is never rewritten. */
export async function prepareBrowserDatabase() {
  if (existsSync('.env')) loadEnvFile('.env');
  if (!process.env.TEST_DATABASE_URL)
    throw new Error('TEST_DATABASE_URL required for browser tests');
  const adminUrl = new URL(process.env.TEST_DATABASE_URL);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(adminUrl.hostname))
    throw new Error('Browser tests require local PostgreSQL');
  const name = `football_e2e_${randomBytes(6).toString('hex')}`;
  const testUrl = new URL(adminUrl);
  testUrl.pathname = `/${name}`;
  const admin = new Pool({ connectionString: adminUrl.toString(), max: 1 });
  let created = false;
  const cleanup = async () => {
    if (created && /^football_e2e_[0-9a-f]{12}$/.test(name))
      await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);
    await admin.end();
  };
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    created = true;
    const { db, pool } = createDatabase(testUrl.toString());
    try {
      await migrate(db, { migrationsFolder: './drizzle' });
      await seedDatabase(db, createFixtures());
      for (const slug of ['demo-a', 'demo-b'] as const) {
        const report = await applyImport(
          db,
          createB06OrganizationExample(slug),
        );
        if (report.errors.length)
          throw new Error('B06 organization fixture rejected');
      }
      const demo = await applyImport(db, createB06Demo());
      if (demo.errors.length)
        throw new Error('Representative browser fixture rejected');
      const fourth = await applyImport(db, createLeagueValidation());
      if (fourth.errors.length)
        throw new Error('Fourth league validation fixture rejected');
      const base = adaptSyntheticFixtures('demo-a');
      const seasonKey = base.records.find(
        (r) => r.type === 'season',
      )!.externalId!;
      const future = importSchema.parse({
        ...base,
        organization: {
          slug: 'casos-b04',
          data: {
            name: 'Casos de prueba B04',
            timezone: 'Europe/Madrid',
            locale: 'es',
            dataKind: 'synthetic',
            branding: null,
          },
        },
        source: {
          ...base.source,
          key: 'browser-edge-v1',
          uri: 'fixture:tests/e2e/database.ts',
          name: 'Casos propios de prueba de navegador',
        },
        records: [
          ...base.records
            .filter(
              (r) =>
                !['ranking', 'standing', 'scorer', 'adjustment'].includes(
                  r.type,
                ),
            )
            .map((r) =>
              r.type === 'match'
                ? { ...r, data: { ...r.data, status: 'pending', result: null } }
                : r,
            ),
          {
            type: 'competition',
            externalId: 'sin-partidos',
            locator: 'empty/competition',
            data: {
              season: { externalId: seasonKey },
              slug: 'sin-partidos',
              name: 'Sin partidos',
              winPoints: 3,
              drawPoints: 1,
              lossPoints: 0,
              tieBreakers: [],
            },
          },
          {
            type: 'stage',
            externalId: 'fase-vacia',
            competition: { externalId: 'sin-partidos' },
            locator: 'empty/stage',
            data: {
              name: 'Fase sin partidos',
              division: null,
              order: 1,
              kind: 'round_robin',
            },
          },
          {
            type: 'round',
            externalId: 'jornada-vacia',
            competition: { externalId: 'sin-partidos' },
            locator: 'empty/round',
            data: {
              stage: { externalId: 'fase-vacia' },
              label: 'Jornada sin partidos',
              order: 1,
            },
          },
        ],
      });
      const edge = await applyImport(db, future);
      if (edge.errors.length) throw new Error('Edge browser fixture rejected');
    } finally {
      await pool.end();
    }
    return { url: testUrl.toString(), cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
