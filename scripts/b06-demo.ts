import { loadEnvFile } from 'node:process';
import { createDatabase } from '../src/db/client';
import {
  createB06Demo,
  createB06OrganizationExample,
} from '../src/adapters/b06-synthetic';
import { applyImport } from '../src/modules/imports/engine';

loadEnvFile('.env');
const { db, pool } = createDatabase(process.env.DATABASE_URL!);
try {
  for (const file of [
    createB06Demo(),
    createB06OrganizationExample('demo-a'),
    createB06OrganizationExample('demo-b'),
  ]) {
    const report = await applyImport(db, file);
    console.log(
      JSON.stringify({
        organization: file.organization.slug,
        status: report.status,
        created: report.created,
        updated: report.updated,
        unchanged: report.unchanged,
        errors: report.errors,
      }),
    );
    if (report.errors.length) process.exitCode = 1;
  }
} finally {
  await pool.end();
}
