import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { resolve } from 'node:path';
import { createDatabase } from '../src/db/client';
import {
  createEstadiManifest,
  estadiInventory,
  guardEstadi,
} from '../src/adapters/estadi-atletisme';
import {
  readManifest,
  readJson,
  writeJson,
  loadJob,
  withJobLock,
} from '../src/modules/extraction/files';
import { assertPermission } from '../src/modules/extraction/acquire';
import {
  checkJob,
  discoverJob,
  extractJob,
  normalizeJob,
  previewJob,
  applyJob,
} from '../src/modules/extraction/pipeline';
import {
  prepareRecovery,
  applyRecovery,
} from '../src/modules/extraction/recovery';
import { importSchema } from '../src/modules/imports/contract';

const [command, manifestPath, directory, ...flags] = process.argv.slice(2);
const options: Record<string, string> = {};
try {
  for (let i = 0; i < flags.length; i += 2) {
    const flag = flags[i];
    if (flag === '--full' && !options[flag]) {
      options[flag] = 'true';
      i--;
      continue;
    }
    if (
      !flag ||
      !['--review', '--by', '--run', '--out'].includes(flag) ||
      !flags[i + 1] ||
      options[flag]
    )
      throw new Error('Unknown, duplicate or incomplete CLI option');
    options[flag] = flags[i + 1]!;
  }
  let output: unknown;
  if (command === 'inventory') output = estadiInventory;
  else if (command === 'init-estadi' && manifestPath) {
    output = createEstadiManifest();
    await writeJson(manifestPath, output);
  } else if (command === 'inspect' && manifestPath) {
    output = {
      state: await loadJob(manifestPath),
      normalization: existsSync(resolve(manifestPath, 'normalization.json'))
        ? await readJson(resolve(manifestPath, 'normalization.json'))
        : null,
    };
  } else {
    if (!manifestPath || !directory)
      throw new Error(
        'Usage: extract <check|discover|extract|normalize|preview|apply|rollback-plan|rollback-apply> manifest.json workdir [--review review.json] [--by reviewer] [--run UUID] [--out file]',
      );
    const manifest = await readManifest(manifestPath);
    const guard =
      manifest.adapter === 'estadi-atletisme' ? guardEstadi : undefined;
    if (command === 'check')
      output = await checkJob(
        manifestPath,
        directory,
        guard,
        options['--full'] === 'true',
      );
    else if (command === 'discover')
      output = await discoverJob(manifestPath, directory, guard);
    else if (command === 'extract') {
      const result = await extractJob(manifestPath, directory, guard);
      output = {
        fingerprint: result.fingerprint,
        resources: result.resources.map((r) => ({
          id: r.id,
          rows: r.rows.length,
          reused: r.reused,
          milliseconds: r.milliseconds,
        })),
        findings: result.findings,
      };
    } else if (command === 'normalize') {
      const result = await normalizeJob(
        manifestPath,
        directory,
        options['--review'],
        guard,
      );
      output = {
        promotable: result.promotable,
        records: result.file?.records.length,
        findings: result.findings,
      };
    } else if (
      ['preview', 'apply', 'rollback-plan', 'rollback-apply'].includes(
        command ?? '',
      )
    ) {
      if (existsSync('.env')) loadEnvFile('.env');
      if (!process.env.DATABASE_URL)
        throw new Error('DATABASE_URL required for B02 preview/apply');
      const { db, pool } = createDatabase(process.env.DATABASE_URL);
      try {
        if (command === 'preview')
          output = await previewJob(
            db,
            manifestPath,
            directory,
            options['--review'],
            guard,
          );
        else if (command === 'apply')
          output = await applyJob(
            db,
            manifestPath,
            directory,
            options['--by'] ?? '',
            options['--review'],
            guard,
          );
        else {
          if (!options['--run'])
            throw new Error('An explicit accepted run UUID is required');
          for (const resource of manifest.resources) {
            assertPermission(manifest, resource);
            guard?.(manifest, resource);
          }
          const base = importSchema.parse(
            await readJson(resolve(directory, 'candidate.json')),
          );
          if (
            base.organization.slug !== manifest.organization.slug ||
            base.source.key !== manifest.source.key
          )
            throw new Error(
              'Recovery candidate does not match manifest organization/source',
            );
          if (command === 'rollback-plan') {
            output = await prepareRecovery(db, base, options['--run']);
            await writeJson(
              options['--out'] ?? resolve(directory, 'recovery.json'),
              output,
            );
          } else {
            if (!options['--by']?.trim())
              throw new Error('Explicit reviewer required for recovery apply');
            output = await withJobLock(directory, async () => {
              const report = await applyRecovery(db, base, options['--run']!);
              await writeJson(
                resolve(directory, `recovery-${Date.now()}.json`),
                { reviewer: options['--by'], report },
              );
              if (['applied', 'unchanged'].includes(report.status)) {
                const state = await loadJob(directory);
                state.lastApplied = {
                  at: new Date().toISOString(),
                  hash: report.inputHash,
                  runId: report.runId,
                };
                await writeJson(resolve(directory, 'state.json'), state);
              }
              return report;
            });
          }
        }
      } finally {
        await pool.end();
      }
    } else
      throw new Error(
        'Unknown extraction command; use inventory or init-estadi to inspect the prepared adapter',
      );
  }
  console.log(JSON.stringify(output, null, 2));
  const result = output as {
    promotable?: boolean;
    errors?: unknown[];
    findings?: { severity: string }[];
    import?: { errors: unknown[] };
  };
  if (
    result?.promotable === false ||
    result?.errors?.length ||
    result?.import?.errors.length ||
    result?.findings?.some((f) => ['error', 'review'].includes(f.severity)) ||
    (Array.isArray(output) && output.some((f) => f.severity === 'error'))
  )
    process.exitCode = 2;
} catch (error) {
  console.error(
    JSON.stringify({
      error:
        error instanceof Error ? error.message : 'Extraction command failed',
    }),
  );
  process.exitCode = 1;
}
