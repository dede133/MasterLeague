import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtemp, cp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { Pool } from 'pg';
import { and, eq, sql, getTableName, is } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDatabase } from '../../src/db/client';
import { seedDatabase } from '../../src/db/seed';
import { createFixtures } from '../../src/db/fixtures';
import { createB06Demo } from '../../src/adapters/b06-synthetic';
import { syntheticManifest } from '../../src/adapters/extraction-synthetic';
import { applyImport } from '../../src/modules/imports/engine';
import {
  checkJob,
  extractJob,
  normalizeJob,
  applyJob,
  previewJob,
} from '../../src/modules/extraction/pipeline';
import {
  applyRecovery,
  prepareRecovery,
} from '../../src/modules/extraction/recovery';
import {
  readJson,
  writeJson,
  loadJob,
  objectHash,
} from '../../src/modules/extraction/files';
import {
  manifestSchema,
  resourceSchema,
} from '../../src/modules/extraction/contracts';
import { loadPortal } from '../../src/db/portal';
import * as s from '../../src/db/schema';
import { createLeagueValidation } from '../../src/adapters/league-validation-synthetic';

const name = `football_b07_test_${randomBytes(6).toString('hex')}`;
let admin: Pool,
  connection: ReturnType<typeof createDatabase>,
  created = false;
const directories: string[] = [];
let baseline: unknown;
let preserved: string[];
let temporaryConnection: string;
const observations: unknown[] = [];
beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    throw new Error('Local PostgreSQL required');
  admin = new Pool({ connectionString: url.toString(), max: 1 });
  await admin.query(`CREATE DATABASE "${name}"`);
  created = true;
  url.pathname = `/${name}`;
  temporaryConnection = url.toString();
  connection = createDatabase(url.toString());
  await migrate(connection.db, { migrationsFolder: './drizzle' });
  await seedDatabase(connection.db, createFixtures());
  expect((await applyImport(connection.db, createB06Demo())).errors).toEqual(
    [],
  );
  preserved = (await connection.db.select().from(s.organizations)).map(
    (r) => r.id,
  );
  baseline = await snapshot(preserved);
}, 60000);
afterAll(async () => {
  try {
    if (connection && baseline) {
      const after = await snapshot(preserved);
      expect(after).toEqual(baseline);
      await writeJson('docs/validation/b07/update-flow.json', {
        dataKind: 'synthetic',
        checkedAt: new Date().toISOString(),
        preservedOrganizations: preserved.length,
        preservedSnapshotBefore: objectHash(baseline),
        preservedSnapshotAfter: objectHash(after),
        observations,
      });
    }
  } finally {
    await connection?.pool.end();
    if (created && /^football_b07_test_[a-f0-9]{12}$/.test(name))
      await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);
    await admin?.end();
    for (const dir of directories)
      if (dir.startsWith(join(tmpdir(), 'football-b07-')))
        await rm(dir, { recursive: true, force: true });
  }
});
async function snapshot(organizationIds: string[]) {
  const tables = Object.values(s)
    .filter((value) => is(value, PgTable))
    .map(getTableName)
    .sort();
  return Object.fromEntries(
    await Promise.all(
      tables.map(async (table) => {
        if (!/^[a-z_]+$/.test(table))
          throw new Error('Unsafe table identifier');
        return [
          table,
          (
            await connection.pool.query(
              `SELECT to_jsonb(t) AS row FROM "${table}" t WHERE ${table === 'organizations' ? 'id' : 'organization_id'} = ANY($1::uuid[]) ORDER BY id`,
              [organizationIds],
            )
          ).rows,
        ];
      }),
    ),
  );
}
async function createJob(slug: string) {
  const root = await mkdtemp(join(tmpdir(), 'football-b07-'));
  directories.push(root);
  for (const publication of [1, 2, 3]) {
    const target = resolve(root, `v${publication}`);
    await cp(
      resolve('fixtures/extraction/scenario', `v${publication}`),
      target,
      { recursive: true },
    );
    const manifest = manifestSchema.parse(
      await readJson(resolve(target, 'manifest.json')),
    );
    manifest.organization.slug = slug;
    await writeJson(resolve(target, 'manifest.json'), manifest);
  }
  return {
    root,
    job: resolve(root, 'job'),
    path: (n: number) => resolve(root, `v${n}`, 'manifest.json'),
    slug,
  };
}
async function prepare(f: Awaited<ReturnType<typeof createJob>>, n: number) {
  expect(await checkJob(f.path(n), f.job)).toEqual([]);
  const extracted = await extractJob(f.path(n), f.job);
  expect(extracted.findings).toEqual([]);
  const normalized = await normalizeJob(f.path(n), f.job);
  expect(
    normalized.findings.filter((i) => ['error', 'review'].includes(i.severity)),
  ).toEqual([]);
  return { extracted, normalized };
}
async function apply(f: Awaited<ReturnType<typeof createJob>>, n: number) {
  await prepare(f, n);
  const preview = await previewJob(connection.db, f.path(n), f.job);
  expect(preview.import.errors).toEqual([]);
  const result = await applyJob(
    connection.db,
    f.path(n),
    f.job,
    'Synthetic fixture test',
  );
  expect(result.errors).toEqual([]);
  return result;
}
const portal = (slug: string) =>
  loadPortal(slug, ['2026-27', 'torneo'], connection.db).then((d) => d!);
async function matchId(slug: string, key: string) {
  const data = await portal(slug);
  const [identity] = await connection.db
    .select()
    .from(s.externalIdentities)
    .where(
      and(
        eq(s.externalIdentities.organizationId, data.catalog.organization.id),
        eq(s.externalIdentities.entityType, 'match'),
        eq(s.externalIdentities.externalId, key),
      ),
    );
  return identity!.targetId;
}

it('imports an unrelated fourth league by the existing B02 contract, then applies an idempotent partial update without affecting the other organizations', async () => {
  const initial = createLeagueValidation();
  const created = await applyImport(connection!.db, initial);
  expect(created.status).toBe('applied');
  expect(created.errors).toEqual([]);
  const rows = await connection!.db
    .select()
    .from(s.organizations)
    .where(eq(s.organizations.slug, 'league-validation'));
  expect(rows).toHaveLength(1);
  const { loadPortal } = await import('../../src/db/portal');
  const initialPortal = await loadPortal(
    'league-validation',
    ['spring-2027'],
    connection!.db,
  );
  const update = createLeagueValidation(true);
  const changed = await applyImport(connection!.db, update);
  expect(changed.status).toBe('applied');
  expect(changed.updated).toBeGreaterThan(0);
  const repeated = await applyImport(connection!.db, update);
  expect(repeated.status).toBe('unchanged');
  expect(repeated.created).toBe(0);
  expect(repeated.updated).toBe(0);
  const afterPortal = await loadPortal(
    'league-validation',
    ['spring-2027'],
    connection!.db,
  );
  expect(
    afterPortal?.sports.matches.find(
      ({ match }) => match.scheduledDate === '2027-03-14',
    )?.match.status,
  ).toBe('finished');
  expect(afterPortal?.publications.documents).toEqual(
    initialPortal?.publications.documents,
  );
  const other = await snapshot(preserved);
  expect(other).toEqual(baseline);
  const portal = await loadPortal(
    'league-validation',
    ['spring-2027'],
    connection!.db,
  );
  expect(portal?.catalog.competitions).toHaveLength(1);
  expect(portal?.catalog.seasons).toHaveLength(2);
  observations.push({
    test: 'fourth-organization-and-idempotent-update',
    created: created.created,
    updated: changed.updated,
    repeat: repeated.status,
    isolated: objectHash(other) === objectHash(baseline),
  });
});

it('extracts three consecutive publications, reuses unchanged resources, preserves IDs and exact repeated state', async () => {
  const f = await createJob('b07-cycle');
  const firstReport = await apply(f, 1);
  const id = await matchId(f.slug, 'm1'),
    changedTime = await matchId(f.slug, 'm3');
  expect(
    (await portal(f.slug)).sports.matches.find((r) => r.match.id === id)?.match
      .homeGoals,
  ).toBeNull();
  const second = await prepare(f, 2);
  expect(
    second.extracted.resources.find((r) => r.id === 'calendar')?.reused,
  ).toBe(true);
  const secondReport = await applyJob(
    connection.db,
    f.path(2),
    f.job,
    'Synthetic fixture test',
  );
  expect(secondReport.errors).toEqual([]);
  expect(
    (await portal(f.slug)).sports.matches.find((r) => r.match.id === id)?.match,
  ).toMatchObject({ status: 'finished', homeGoals: 2, awayGoals: 1 });
  const third = await apply(f, 3);
  expect(third.created).toBe(0);
  const current = await portal(f.slug);
  expect(current.sports.matches).toHaveLength(4);
  expect(
    current.sports.matches.find((r) => r.match.id === id)?.match,
  ).toMatchObject({ homeGoals: 1, awayGoals: 1 });
  expect(
    current.sports.matches.find((r) => r.match.id === changedTime)?.match
      .scheduledTime,
  ).toBe('20:30:00');
  expect(
    current.sports.matches.filter((r) => r.match.status === 'postponed'),
  ).toHaveLength(1);
  expect(
    current.sports.scorers[0]?.rows.map((r) => r.row.goals).sort(),
  ).toEqual([1, 1]);
  expect(current.lastApplied).toBeInstanceOf(Date);
  const before = await snapshot([current.catalog.organization.id]);
  const processing = (await loadJob(f.job)).extractionRuns;
  const repeated = await apply(f, 3);
  expect(repeated.status).toBe('unchanged');
  expect((await loadJob(f.job)).extractionRuns).toBe(processing);
  expect(await snapshot([current.catalog.organization.id])).toEqual(before);
  observations.push({
    test: 'three-publications-and-exact-repeat',
    publications: [firstReport, secondReport, third].map((r) => ({
      status: r.status,
      created: r.created,
      updated: r.updated,
      unchanged: r.unchanged,
      runId: r.runId,
    })),
    stableMatchId: id,
    finalScore: current.sports.matches.find((r) => r.match.id === id)?.match
      .homeGoals,
    extractionRuns: processing,
    repeat: {
      status: repeated.status,
      created: repeated.created,
      updated: repeated.updated,
      hash: repeated.inputHash,
    },
    snapshotBefore: objectHash(before),
    snapshotAfter: objectHash(
      await snapshot([current.catalog.organization.id]),
    ),
  });
}, 30000);

it('blocks ambiguous rows until an explicit local correction; failed retrieval keeps last applied data', async () => {
  const f = await createJob('b07-review');
  await apply(f, 1);
  const last = (await loadJob(f.job)).lastApplied;
  const source = resolve(f.root, 'v2/results.csv');
  await writeFile(
    source,
    (await readFile(source, 'utf8')).replace(
      '"2","1","finished"',
      '"2?","1","finished"',
    ),
  );
  await checkJob(f.path(2), f.job);
  const raw = await extractJob(f.path(2), f.job);
  expect((await normalizeJob(f.path(2), f.job)).promotable).toBe(false);
  await expect(
    applyJob(connection.db, f.path(2), f.job, 'Synthetic fixture test'),
  ).rejects.toThrow('pending review');
  expect((await loadJob(f.job)).lastApplied).toEqual(last);
  const review = resolve(f.root, 'review.json');
  await writeJson(review, {
    version: 1,
    fingerprint: raw.fingerprint,
    reviewer:
      'Authored synthetic correction, not a real-world human accuracy study',
    reviewedAt: '2026-12-05T12:00:00Z',
    decisions: [
      {
        resource: 'results',
        row: '1',
        action: 'correct',
        cells: { homeGoals: '2' },
        reason: 'Corrected against the authored expected synthetic value',
      },
    ],
  });
  expect((await normalizeJob(f.path(2), f.job, review)).promotable).toBe(true);
  expect(
    (
      await applyJob(
        connection.db,
        f.path(2),
        f.job,
        'Synthetic fixture test',
        review,
      )
    ).errors,
  ).toEqual([]);
  const data = await portal(f.slug),
    before = data.sports.matches.map((r) => r.match);
  await rm(source);
  expect((await checkJob(f.path(2), f.job))[0]?.severity).toBe('error');
  await expect(
    applyJob(connection.db, f.path(2), f.job, 'Synthetic fixture test', review),
  ).rejects.toThrow();
  expect((await portal(f.slug)).sports.matches.map((r) => r.match)).toEqual(
    before,
  );
  observations.push({
    test: 'ambiguous-data-and-resource-failure',
    blockedUntilExplicitCellCorrection: true,
    lastAppliedMatchesRetained: true,
  });
}, 30000);

it('rejects modified candidates and flags individual goals exceeding compatible published team totals', async () => {
  const f = await createJob('b07-validation');
  await apply(f, 1);
  await prepare(f, 2);
  const candidatePath = resolve(f.job, 'candidate.json');
  const candidate = JSON.parse(await readFile(candidatePath, 'utf8'));
  candidate.organization.data.name = 'Edited outside reviewed normalization';
  await writeJson(candidatePath, candidate);
  await expect(
    applyJob(connection.db, f.path(2), f.job, 'Synthetic fixture test'),
  ).rejects.toThrow('Candidate or review changed');
  const scorers = resolve(f.root, 'v2/scorers.csv');
  await writeFile(
    scorers,
    (await readFile(scorers, 'utf8')).replace('"2"\r\n', '"20"\r\n'),
  );
  await checkJob(f.path(2), f.job);
  await extractJob(f.path(2), f.job);
  const normalized = await normalizeJob(f.path(2), f.job);
  expect(
    normalized.findings.some((r) => r.code === 'individual-goals-exceed-team'),
  ).toBe(true);
  await expect(
    applyJob(connection.db, f.path(2), f.job, 'Synthetic fixture test'),
  ).rejects.toThrow('pending review');
}, 30000);

it('detects published inconsistencies without replacing them with calculated values', async () => {
  const f = await createJob('b07-published');
  await apply(f, 1);
  const source = resolve(f.root, 'v2/standings.html');
  const original = await readFile(source, 'utf8');
  const changed = original.replace(
    /<td>2<\/td>(\s*<td>1<\/td>\s*<td>1<\/td>\s*<td>3<\/td>)/,
    '<td>5</td>$1',
  );
  expect(changed).not.toBe(original); // Authored fixture mutation also works after formatting whitespace.
  await writeFile(source, changed);
  const prepared = await prepare(f, 2);
  expect(
    prepared.normalized.findings.some(
      (r) => r.code === 'published-goal-difference',
    ),
  ).toBe(true);
  const preview = await previewJob(connection.db, f.path(2), f.job);
  expect(
    preview.import.warnings.some((w) => w.code === 'published-differs'),
  ).toBe(true);
  expect(preview.import.discrepancies.some((d) => d.differences.length)).toBe(
    true,
  );
  expect(
    (
      await applyJob(
        connection.db,
        f.path(2),
        f.job,
        'Synthetic discrepancy deliberately retained',
      )
    ).errors,
  ).toEqual([]);
  expect(
    (await portal(f.slug)).sports.snapshots[0]?.rows.some(
      (r) => r.goalsFor === 5,
    ),
  ).toBe(true);
}, 30000);

it('rolls back all sporting writes on SQL failure and leaves the last successful job marker intact', async () => {
  const f = await createJob('b07-atomic');
  await apply(f, 1);
  await apply(f, 2);
  await prepare(f, 3);
  const data = await portal(f.slug),
    before = data.sports.matches.map((r) => r.match),
    last = (await loadJob(f.job)).lastApplied;
  const org = data.catalog.organization.id;
  await connection.db.execute(
    sql.raw(
      `CREATE FUNCTION b07_test_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.organization_id='${org}'::uuid AND NEW.scheduled_time='20:30'::time THEN RAISE EXCEPTION 'intentional B07 transaction test'; END IF; RETURN NEW; END; $$; CREATE TRIGGER b07_test_failure BEFORE UPDATE ON matches FOR EACH ROW EXECUTE FUNCTION b07_test_fail();`,
    ),
  );
  try {
    const failed = await applyJob(
      connection.db,
      f.path(3),
      f.job,
      'Synthetic fixture test',
    );
    expect(failed.status).toBe('failed');
    expect(failed.errors[0]?.code).toBe('transaction-rolled-back');
    expect((await portal(f.slug)).sports.matches.map((r) => r.match)).toEqual(
      before,
    );
    expect((await loadJob(f.job)).lastApplied).toEqual(last);
  } finally {
    await connection.db.execute(
      sql.raw(
        'DROP TRIGGER b07_test_failure ON matches; DROP FUNCTION b07_test_fail();',
      ),
    );
  }
  expect(
    (await applyJob(connection.db, f.path(3), f.job, 'Synthetic fixture test'))
      .errors,
  ).toEqual([]);
}, 30000);

it('previews and compensates the latest update-only lot through B02, preserving created records and history', async () => {
  const f = await createJob('b07-recovery');
  const initial = await apply(f, 1);
  const base1 = (await normalizeJob(f.path(1), f.job)).file!;
  await expect(
    prepareRecovery(connection.db, base1, initial.runId!),
  ).rejects.toThrow('cannot remove');
  await apply(f, 2);
  const third = await apply(f, 3);
  const base = (await normalizeJob(f.path(3), f.job)).file!;
  const inverse = await prepareRecovery(connection.db, base, third.runId!);
  expect(inverse.records.length).toBeGreaterThan(0);
  const recovered = await applyRecovery(connection.db, base, third.runId!);
  expect(recovered.errors).toEqual([]);
  const data = await portal(f.slug),
    id = await matchId(f.slug, 'm1');
  expect(
    data.sports.matches.find((r) => r.match.id === id)?.match,
  ).toMatchObject({ homeGoals: 2, awayGoals: 1 });
  expect(data.publications.documents[0]?.version).toBe('1');
  expect(data.sports.matches).toHaveLength(4);
  await expect(
    prepareRecovery(connection.db, base, third.runId!),
  ).rejects.toThrow('latest');
  observations.push({
    test: 'compensating-recovery',
    revertedRun: third.runId,
    compensationRun: recovered.runId,
    preservedMatchCount: data.sports.matches.length,
    scoreAfterRecovery: data.sports.matches.find((r) => r.match.id === id)
      ?.match.homeGoals,
  });
}, 30000);

it('routes actual local OCR through review corrections and the unchanged B02 importer', async () => {
  const f = await createJob('b07-ocr');
  const sample = (
    (await readJson('fixtures/extraction/images/expected.json')) as {
      filename: string;
      resource: unknown;
      expected: Record<string, string>[];
    }[]
  )[0]!;
  const resource = resourceSchema.parse({
    ...(sample.resource as object),
    id: 'ocr',
    path: 'image.png',
    defaults: { status: 'pending' },
  });
  await cp(
    resolve('fixtures/extraction/images', sample.filename),
    resolve(f.root, 'v1/image.png'),
  );
  const manifest = manifestSchema.parse({
    ...syntheticManifest(1, f.slug),
    resources: [resource],
  });
  await writeJson(f.path(1), manifest);
  await checkJob(f.path(1), f.job);
  const raw = await extractJob(f.path(1), f.job);
  expect(raw.resources[0]?.rows).toHaveLength(4);
  expect((await normalizeJob(f.path(1), f.job)).promotable).toBe(false);
  const review = resolve(f.root, 'ocr-review.json');
  await writeJson(review, {
    version: 1,
    fingerprint: raw.fingerprint,
    reviewer:
      'Synthetic authored ground-truth correction test; not a human precision claim',
    reviewedAt: '2026-12-05T12:00:00Z',
    decisions: sample.expected.map((cells, index) => ({
      resource: 'ocr',
      row: String(index + 1),
      action: 'correct',
      cells,
      reason:
        'Every cell explicitly compared with the authored synthetic expected values',
    })),
  });
  expect((await normalizeJob(f.path(1), f.job, review)).promotable).toBe(true);
  expect(
    (
      await applyJob(
        connection.db,
        f.path(1),
        f.job,
        'Synthetic fixture test',
        review,
      )
    ).errors,
  ).toEqual([]);
  expect((await portal(f.slug)).sports.matches).toHaveLength(4);
  observations.push({
    test: 'real-local-ocr-and-authored-review',
    rows: 4,
    unreviewedPromotionBlocked: true,
    correctedFromAuthoredGroundTruth: true,
    isRealWorldHumanAccuracyStudy: false,
  });
}, 30000);

it('executes CLI preview, explicit apply, repeat and inspect against the temporary database', async () => {
  const f = await createJob('b07-cli');
  await prepare(f, 1);
  const cli = (args: string[]) => {
    const result = spawnSync(
      process.execPath,
      ['--import', 'tsx', 'scripts/extract.ts', ...args],
      {
        encoding: 'utf8',
        env: { ...process.env, DATABASE_URL: temporaryConnection },
      },
    );
    expect(result.status, result.stderr).toBe(0);
    return JSON.parse(result.stdout);
  };
  expect(cli(['preview', f.path(1), f.job]).import.errors).toEqual([]);
  const first = cli(['apply', f.path(1), f.job, '--by', 'synthetic-cli-test']);
  expect(first.status).toBe('applied');
  expect(
    cli(['apply', f.path(1), f.job, '--by', 'synthetic-cli-test']).status,
  ).toBe('unchanged');
  expect(cli(['inspect', f.job]).state.lastApplied.runId).toBe(first.runId);
  observations.push({
    test: 'cli-preview-apply-repeat-inspect',
    status: 'passed',
    runId: first.runId,
  });
}, 30000);
