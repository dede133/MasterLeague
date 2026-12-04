import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { ZodError } from 'zod';
import { createDatabase } from '../src/db/client';
import { readImportFile } from '../src/modules/imports/read-file';
import {
  applyImport,
  getImportResult,
  previewImport,
} from '../src/modules/imports/engine';

async function main() {
  const [command, pathOrOrganization, runId] = process.argv.slice(2);
  if (
    !['validate', 'preview', 'apply', 'show'].includes(command ?? '') ||
    !pathOrOrganization ||
    (command === 'show' && !runId)
  )
    throw new Error(
      'Usage: import <validate|preview|apply> <file.json>, or import show <organization-slug> <run-id>',
    );
  const file =
    command === 'show' ? null : await readImportFile(pathOrOrganization);
  if (command === 'validate') {
    console.log(
      JSON.stringify(
        {
          version: 1,
          valid: true,
          databaseChecked: false,
          records: file!.records.length,
          aliases: file!.aliases.length,
        },
        null,
        2,
      ),
    );
    return;
  }
  if (existsSync('.env')) loadEnvFile('.env');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const { db, pool } = createDatabase(process.env.DATABASE_URL);
  try {
    const result =
      command === 'show'
        ? await getImportResult(db, pathOrOrganization, runId!)
        : command === 'preview'
          ? await previewImport(db, file)
          : await applyImport(db, file);
    console.log(JSON.stringify(result, null, 2));
    if (!result) process.exitCode = 2;
    else if (
      command !== 'show' &&
      'status' in result &&
      (result.status === 'blocked' || result.status === 'failed')
    )
      process.exitCode = result.status === 'blocked' ? 3 : 4;
  } finally {
    await pool.end();
  }
}
main().catch((error: unknown) => {
  if (error instanceof ZodError)
    console.error(
      JSON.stringify(
        {
          status: 'invalid',
          errors: error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
        null,
        2,
      ),
    );
  else if (error instanceof SyntaxError)
    console.error(
      JSON.stringify({ status: 'invalid', error: 'Malformed JSON' }, null, 2),
    );
  else
    console.error(
      JSON.stringify(
        {
          status: 'failed',
          error:
            error instanceof Error &&
            (error.message.startsWith('Usage:') ||
              error.message.startsWith('Import ') ||
              error.message === 'DATABASE_URL is required')
              ? error.message
              : 'Cannot read or process import. Check JSON, file path and local database configuration.',
        },
        null,
        2,
      ),
    );
  process.exitCode =
    error instanceof ZodError || error instanceof SyntaxError ? 2 : 4;
});
