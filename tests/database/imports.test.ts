import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq, getTableName, is } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { createDatabase, type Database } from '../../src/db/client';
import * as s from '../../src/db/schema';
import { seedDatabase } from '../../src/db/seed';
import { fixtureId } from '../../src/db/fixtures';
import { adaptSyntheticFixtures } from '../../src/adapters/local-synthetic';
import {
  importSchema,
  normalizeTeamName,
  type EntityType,
  type ImportFile,
} from '../../src/modules/imports/contract';
import {
  applyImport,
  getImportResult,
  previewImport,
} from '../../src/modules/imports/engine';
import { readImportFile } from '../../src/modules/imports/read-file';

const databaseName = `football_b02_test_${randomBytes(6).toString('hex')}`;
let admin: Pool | undefined;
let connection: ReturnType<typeof createDatabase> | undefined;
let db: Database;
let created = false;
const a = adaptSyntheticFixtures('demo-a');
const b = adaptSyntheticFixtures('demo-b');
const compA = { externalId: fixtureId('liga-a') };
const compB = { externalId: fixtureId('torneo-b') };
beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL)
    throw new Error('TEST_DATABASE_URL is required');
  const url = new URL(process.env.TEST_DATABASE_URL);
  if (
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    !/^football_b02_test_[0-9a-f]{12}$/.test(databaseName)
  )
    throw new Error('Only a generated local test database is allowed');
  admin = new Pool({ connectionString: url.toString(), max: 1 });
  await admin.query(`CREATE DATABASE "${databaseName}"`);
  created = true;
  url.pathname = `/${databaseName}`;
  connection = createDatabase(url.toString());
  db = connection.db;
  await migrate(db, { migrationsFolder: './drizzle' });
});
beforeEach(async () => {
  if (
    !created ||
    !connection ||
    !/^football_b02_test_[0-9a-f]{12}$/.test(databaseName)
  )
    throw new Error('Unsafe test cleanup');
  await connection.pool.query('TRUNCATE organizations CASCADE');
});
afterAll(async () => {
  try {
    if (connection) await connection.pool.end();
    if (
      created &&
      admin &&
      /^football_b02_test_[0-9a-f]{12}$/.test(databaseName)
    )
      await admin.query(`DROP DATABASE "${databaseName}"`);
  } finally {
    if (admin) await admin.end();
  }
});
async function snapshot(all = true) {
  const ignored = new Set([
    'sources',
    'import_runs',
    'evidence',
    'external_identities',
    'team_aliases',
  ]);
  const tables = Object.values(s)
    .filter((value) => is(value, PgTable))
    .map(getTableName)
    .filter((name) => all || !ignored.has(name))
    .sort();
  return Object.fromEntries(
    await Promise.all(
      tables.map(async (name) => {
        if (!/^[a-z_]+$/.test(name)) throw new Error('Unsafe identifier');
        const result = await connection!.pool.query<{ row: unknown }>(
          `SELECT to_jsonb(t) AS row FROM "${name}" t ORDER BY id`,
        );
        return [name, result.rows.map((r) => r.row)];
      }),
    ),
  );
}
async function initial(file = a) {
  const report = await applyImport(db, file);
  expect(report.errors).toEqual([]);
  expect(report.status).toBe('applied');
  return report;
}
async function internal(type: EntityType, externalId: string, slug = 'demo-a') {
  const [organization] = await db
    .select()
    .from(s.organizations)
    .where(eq(s.organizations.slug, slug));
  const [identity] = await db
    .select()
    .from(s.externalIdentities)
    .where(
      and(
        eq(s.externalIdentities.organizationId, organization!.id),
        eq(s.externalIdentities.entityType, type),
        eq(s.externalIdentities.externalId, externalId),
      ),
    );
  if (!identity) throw new Error('Missing test identity');
  return identity.targetId;
}
async function match(key = 'a-m1', slug = 'demo-a') {
  const id = await internal('match', fixtureId(key), slug);
  const [row] = await db.select().from(s.matches).where(eq(s.matches.id, id));
  return row!;
}
function patch(
  records: unknown[],
  aliases: unknown[] = [],
  base = a,
): ImportFile {
  return importSchema.parse({
    version: 1,
    organization: { slug: base.organization.slug },
    source: base.source,
    observedAt: '2099-01-03T00:00:00Z',
    records,
    aliases,
  });
}
function matchPatch(data: unknown, key = 'a-m1') {
  return {
    type: 'match',
    externalId: fixtureId(key),
    competition: compA,
    locator: `test/${key}`,
    data,
  };
}

describe('initial imports and safe preview', () => {
  it('previews an empty database without writing even import metadata', async () => {
    const before = await snapshot();
    const report = await previewImport(db, a);
    expect(report.errors).toEqual([]);
    expect(report.created).toBe(44);
    expect(report.runId).toBeNull();
    expect(report.discrepancies.some((d) => d.differences.length > 0)).toBe(
      true,
    );
    expect(await snapshot()).toEqual(before);
  });
  it('imports both B01 structures with independent internal IDs and full provenance', async () => {
    await initial();
    await initial(b);
    expect(await db.select().from(s.organizations)).toHaveLength(2);
    expect(await db.select().from(s.matches)).toHaveLength(11);
    expect(await db.select().from(s.seasons)).toHaveLength(3);
    expect(await db.select().from(s.groups)).toHaveLength(2);
    expect(await db.select().from(s.scorerRows)).toHaveLength(2);
    expect((await match()).id).not.toBe(fixtureId('a-m1'));
    const evidence = await db.select().from(s.evidence);
    expect(evidence.length).toBeGreaterThan(44);
    expect(evidence.every((e) => !!e.locator && !!e.original)).toBe(true);
  });
  it('repeats an identical input without changing any row or adding another run', async () => {
    const first = await initial();
    const before = await snapshot();
    const repeated = await applyImport(db, a);
    expect(repeated).toMatchObject({
      status: 'unchanged',
      created: 0,
      updated: 0,
      identityBindings: 0,
      aliasesCreated: 0,
      unchanged: 44,
      runId: first.runId,
    });
    expect(await snapshot()).toEqual(before);
  });
  it('does not skip an old hash when the current database has changed', async () => {
    const first = await initial();
    const row = await match();
    await db
      .update(s.matches)
      .set({ homeGoals: 2 })
      .where(eq(s.matches.id, row.id));
    const restored = await applyImport(db, a);
    expect(restored).toMatchObject({
      status: 'applied',
      created: 0,
      updated: 1,
    });
    expect(restored.runId).not.toBe(first.runId);
    expect((await match()).homeGoals).toBe(0);
  });
  it('binds pre-existing B01 fixtures explicitly without changing sports data', async () => {
    await seedDatabase(db);
    const before = await snapshot(false);
    const first = await applyImport(db, adaptSyntheticFixtures('demo-a', true));
    const second = await applyImport(
      db,
      adaptSyntheticFixtures('demo-b', true),
    );
    expect(first.errors).toEqual([]);
    expect(second.errors).toEqual([]);
    expect(first).toMatchObject({
      created: 0,
      updated: 0,
      identityBindings: 44,
    });
    expect(await snapshot(false)).toEqual(before);
  });
});

describe('partial updates and match identity', () => {
  it('corrects a score and changes a schedule without generating another match', async () => {
    await initial();
    const before = await match();
    const correction = await applyImport(
      db,
      await readImportFile('fixtures/imports/score-correction.json'),
    );
    expect(correction).toMatchObject({
      status: 'applied',
      created: 0,
      updated: 1,
    });
    expect(await match()).toMatchObject({
      id: before.id,
      homeGoals: 1,
      awayGoals: 0,
    });
    const repeatedBefore = await snapshot();
    const repeated = await applyImport(
      db,
      await readImportFile('fixtures/imports/score-correction.json'),
    );
    expect(repeated).toMatchObject({
      status: 'unchanged',
      updated: 0,
      runId: correction.runId,
    });
    expect(await snapshot()).toEqual(repeatedBefore);
    const schedule = await applyImport(
      db,
      await readImportFile('fixtures/imports/schedule-change.json'),
    );
    expect(schedule.updated).toBe(1);
    expect(await match()).toMatchObject({
      id: before.id,
      homeGoals: 1,
      awayGoals: 0,
      scheduledDate: '2099-11-04',
      scheduledTime: '22:15:00',
    });
    expect(await db.select().from(s.matches)).toHaveLength(5);
  });
  it('keeps records absent from a partial round update', async () => {
    await initial();
    const other = await match('a-m1');
    const report = await applyImport(
      db,
      await readImportFile('fixtures/imports/round-update.json'),
    );
    expect(report.updated).toBe(1);
    expect(report.created).toBe(0);
    expect(await match('a-m3')).toMatchObject({
      status: 'finished',
      homeGoals: 1,
      awayGoals: 1,
      scheduledDate: null,
      pitchId: null,
    });
    expect(await match('a-m1')).toEqual(other);
    expect(await db.select().from(s.matches)).toHaveLength(5);
    expect(await db.select().from(s.byes)).toHaveLength(3);
  });
  it('supports postponed, confirmed zero and unknown results distinctly', async () => {
    await initial();
    expect(
      (
        await applyImport(
          db,
          await readImportFile('fixtures/imports/valid-zero.json'),
        )
      ).errors,
    ).toEqual([]);
    expect(await match()).toMatchObject({
      status: 'finished',
      homeGoals: 0,
      awayGoals: 0,
    });
    await applyImport(
      db,
      await readImportFile('fixtures/imports/postponed.json'),
    );
    expect(await match('a-m3')).toMatchObject({
      status: 'postponed',
      homeGoals: null,
      awayGoals: null,
    });
    await applyImport(
      db,
      await readImportFile('fixtures/imports/unknown-result.json'),
    );
    expect(await match()).toMatchObject({
      status: 'pending',
      homeGoals: null,
      awayGoals: null,
      resultEvidenceId: null,
    });
  });
  it('distinguishes omitted values, explicit unknown and clear, retaining submitted intent', async () => {
    await initial();
    const first = await match();
    await applyImport(
      db,
      patch([matchPatch({ dateRaw: 'Nueva referencia sintética' })]),
    );
    expect((await match()).scheduledTime).toBe(first.scheduledTime);
    const clear = await applyImport(
      db,
      await readImportFile('fixtures/imports/explicit-clear.json'),
    );
    expect(clear.changes[0]!.fields.scheduledTime).toMatchObject({
      before: '21:00:00',
      after: null,
      intent: 'clear',
    });
    expect(await match()).toMatchObject({
      scheduledTime: null,
      homeGoals: null,
      status: 'pending',
    });
    const unknown = await applyImport(
      db,
      patch([matchPatch({ scheduledTime: null })]),
    );
    expect(unknown.updated).toBe(0);
    const saved = await getImportResult(db, 'demo-a', unknown.runId!);
    expect(saved!.report).toHaveProperty(
      'input.records.0.data.scheduledTime',
      null,
    );
  });
  it('revalidates state after preview and preserves a concurrent score correction', async () => {
    await initial();
    const file = patch([matchPatch({ scheduledTime: '22:20' })]);
    const beforePreview = await snapshot();
    const preview = await previewImport(db, file);
    expect(preview.errors).toEqual([]);
    expect(await snapshot()).toEqual(beforePreview);
    const row = await match();
    await db
      .update(s.matches)
      .set({ homeGoals: 4 })
      .where(eq(s.matches.id, row.id));
    const result = await applyImport(db, file);
    expect(result.errors).toEqual([]);
    expect(await match()).toMatchObject({
      id: row.id,
      scheduledTime: '22:20:00',
      homeGoals: 4,
      awayGoals: 0,
    });
  });
  it('updates snapshot timestamps through the PostgreSQL date encoder', async () => {
    await initial();
    const result = await applyImport(
      db,
      patch([
        {
          type: 'ranking',
          externalId: fixtureId('a-standings'),
          competition: compA,
          locator: 'test/publication',
          data: { publishedAt: '2099-01-02T10:00:00+01:00' },
        },
      ]),
    );
    expect(result.errors).toEqual([]);
    expect(result.status).toBe('applied');
    const [snapshot] = await db
      .select()
      .from(s.rankingSnapshots)
      .where(
        eq(
          s.rankingSnapshots.id,
          await internal('ranking', fixtureId('a-standings')),
        ),
      );
    expect(snapshot!.publishedAt!.toISOString()).toBe(
      '2099-01-02T09:00:00.000Z',
    );
  });
});

describe('identities, aliases and isolation', () => {
  it('resolves an explicit normalized alias without creating another team', async () => {
    await initial();
    const count = (await db.select().from(s.teams)).length;
    const result = await applyImport(
      db,
      await readImportFile('fixtures/imports/team-alias.json'),
    );
    expect(result.errors).toEqual([]);
    expect(result.updated).toBe(0);
    expect(await db.select().from(s.teams)).toHaveLength(count);
  });
  it('blocks ambiguous alias declarations, and never uses fuzzy names', async () => {
    await initial();
    expect(
      (
        await previewImport(
          db,
          await readImportFile('fixtures/imports/ambiguous-alias.json'),
        )
      ).errors.some((e) => e.code === 'duplicate-alias'),
    ).toBe(true);
    const fixture = a.records.find((r) => r.type === 'entry')!;
    const typo = patch([{ ...fixture, data: { team: { name: 'Azul dem0' } } }]);
    expect(
      (await previewImport(db, typo)).errors.some(
        (e) => e.code === 'unknown-team',
      ),
    ).toBe(true);
  });
  it('reports stored ambiguities and accepts an explicit correspondence', async () => {
    await initial();
    const [existing] = await db.select().from(s.teamAliases);
    const other = await internal('team', fixtureId('a-team-2'));
    await db.insert(s.teamAliases).values([
      {
        ...existing!,
        id: undefined,
        name: 'Ambiguo',
        normalizedName: normalizeTeamName('Ambiguo'),
      },
      {
        ...existing!,
        id: undefined,
        name: 'AMBIGUO',
        normalizedName: normalizeTeamName('Ambiguo'),
        teamId: other,
      },
    ]);
    const fixture = a.records.find((r) => r.type === 'entry')!;
    const ambiguous = patch([
      { ...fixture, data: { team: { name: '  ambiguo ' } } },
    ]);
    expect(
      (await applyImport(db, ambiguous)).errors.some(
        (e) => e.code === 'ambiguous-team',
      ),
    ).toBe(true);
    const explicit = patch([
      { ...fixture, data: { team: { internalId: existing!.teamId } } },
    ]);
    expect((await applyImport(db, explicit)).errors).toEqual([]);
  });
  it('normalizes canonical names only inside the specified competition', async () => {
    await initial();
    const file = patch([
      {
        type: 'team',
        lookupName: ' AZUL   DEMO ',
        competition: compA,
        locator: 'team/name',
        data: { name: 'Azul revisado sintético' },
      },
    ]);
    expect((await applyImport(db, file)).updated).toBe(1);
    const unknown = patch([
      {
        type: 'team',
        lookupName: 'Azul revisado sintético',
        competition: compB,
        locator: 'team/wrong-competition',
        data: { name: 'Wrong' },
      },
    ]);
    expect((await previewImport(db, unknown)).errors.length).toBeGreaterThan(0);
  });
  it('separates identical source/external keys in different organizations', async () => {
    await initial();
    await initial(b);
    const row = {
      type: 'team',
      externalId: 'shared-external-team',
      locator: 'shared/team',
      data: { slug: 'shared-team', name: 'Equipo compartido ficticio' },
    };
    expect((await applyImport(db, patch([row]))).errors).toEqual([]);
    expect((await applyImport(db, patch([row], [], b))).errors).toEqual([]);
    const ai = await internal('team', 'shared-external-team');
    const bi = await internal('team', 'shared-external-team', 'demo-b');
    expect(ai).not.toBe(bi);
    await applyImport(db, patch([{ ...row, data: { name: 'Cambio solo A' } }]));
    const [teamB] = await db.select().from(s.teams).where(eq(s.teams.id, bi));
    expect(teamB!.name).toBe('Equipo compartido ficticio');
  });
  it('scopes external keys to competitions within the same organization', async () => {
    await initial(b);
    const second = { externalId: fixtureId('liga-b') };
    const report = await applyImport(
      db,
      patch(
        [
          {
            type: 'round',
            externalId: 'shared-round',
            competition: compB,
            locator: 'shared/round/first',
            data: {
              stage: { externalId: fixtureId('b-groups') },
              label: 'Otra jornada',
              order: 2,
            },
          },
          {
            type: 'round',
            externalId: 'shared-round',
            competition: second,
            locator: 'shared/round/second',
            data: {
              stage: { externalId: fixtureId('b-league') },
              label: 'Otra jornada',
              order: 4,
            },
          },
        ],
        [],
        b,
      ),
    );
    expect(report.errors).toEqual([]);
    expect(report.created).toBe(2);
    const mappings = await db
      .select()
      .from(s.externalIdentities)
      .where(eq(s.externalIdentities.externalId, 'shared-round'));
    expect(new Set(mappings.map((m) => m.competitionId)).size).toBe(2);
    expect(new Set(mappings.map((m) => m.targetId)).size).toBe(2);
    const secondCompetition = await internal(
      'competition',
      fixtureId('liga-b'),
      'demo-b',
    );
    const wrong = mappings.find((m) => m.competitionId === secondCompetition)!;
    const rejected = await applyImport(
      db,
      patch(
        [
          {
            type: 'match',
            externalId: fixtureId('b-m1'),
            competition: compB,
            locator: 'foreign/round',
            data: { round: { internalId: wrong.targetId } },
          },
        ],
        [],
        b,
      ),
    );
    expect(rejected.errors.some((e) => e.code === 'competition-mismatch')).toBe(
      true,
    );
  });
  it('uses the same alias text independently in two competitions', async () => {
    await initial(b);
    const second = { externalId: fixtureId('liga-b') };
    const declarations = [
      {
        competition: compB,
        name: 'Mi equipo',
        team: { externalId: fixtureId('b-team-1') },
        locator: 'alias/first',
      },
      {
        competition: second,
        name: 'Mi equipo',
        team: { externalId: fixtureId('b-team-2') },
        locator: 'alias/second',
      },
    ];
    expect((await applyImport(db, patch([], declarations, b))).errors).toEqual(
      [],
    );
    const firstEntry = b.records.find(
      (r) =>
        r.type === 'entry' &&
        r.competition &&
        'externalId' in r.competition &&
        r.competition.externalId === fixtureId('torneo-b') &&
        'team' in r.data &&
        (r.data.team as { externalId: string }).externalId ===
          fixtureId('b-team-1'),
    )!;
    const secondEntry = b.records.find(
      (r) =>
        r.type === 'entry' &&
        r.competition &&
        'externalId' in r.competition &&
        r.competition.externalId === fixtureId('liga-b') &&
        'team' in r.data &&
        (r.data.team as { externalId: string }).externalId ===
          fixtureId('b-team-2'),
    )!;
    const resolved = await applyImport(
      db,
      patch(
        [
          { ...firstEntry, data: { team: { name: ' MI EQUIPO ' } } },
          { ...secondEntry, data: { team: { name: 'Mi equipo' } } },
        ],
        [],
        b,
      ),
    );
    expect(resolved.errors).toEqual([]);
    expect(resolved.unchanged).toBe(2);
  });
  it('rejects explicit foreign targets and foreign competition references', async () => {
    await initial();
    const reportB = await initial(b);
    const before = await snapshot(false);
    const foreignId = await internal('match', fixtureId('b-m1'), 'demo-b');
    const target = patch([
      { ...matchPatch({ scheduledTime: '22:00' }), targetId: foreignId },
    ]);
    expect(
      (await applyImport(db, target)).errors.some(
        (e) => e.code === 'identity-rebinding',
      ),
    ).toBe(true);
    const differentCompetition = patch([
      {
        ...matchPatch({}),
        competition: {
          internalId: await internal(
            'competition',
            fixtureId('torneo-b'),
            'demo-b',
          ),
        },
      },
    ]);
    expect(
      (await applyImport(db, differentCompetition)).errors.length,
    ).toBeGreaterThan(0);
    expect(await snapshot(false)).toEqual(before);
    expect(await getImportResult(db, 'demo-a', reportB.runId!)).toBeNull();
  });
});

describe('errors and transaction integrity', () => {
  it('executes validate, preview, apply and show through the CLI against the owned test database', async () => {
    const url = new URL(process.env.TEST_DATABASE_URL!);
    url.pathname = `/${databaseName}`;
    const cli = (...args: string[]) =>
      spawnSync(
        process.execPath,
        ['--import', 'tsx', 'scripts/import.ts', ...args],
        {
          env: { ...process.env, DATABASE_URL: url.toString() },
          encoding: 'utf8',
          timeout: 15000,
        },
      );
    expect(cli('validate', 'fixtures/imports/initial-a.json').status).toBe(0);
    const before = await snapshot();
    const preview = cli('preview', 'fixtures/imports/initial-a.json');
    expect(preview.status, preview.stderr).toBe(0);
    expect(await snapshot()).toEqual(before);
    const applied = cli('apply', 'fixtures/imports/initial-a.json');
    expect(applied.status, applied.stderr).toBe(0);
    const report = JSON.parse(applied.stdout) as {
      runId: string;
      status: string;
    };
    expect(report.status).toBe('applied');
    const shown = cli('show', 'demo-a', report.runId);
    expect(shown.status, shown.stderr).toBe(0);
    expect(JSON.parse(shown.stdout)).toMatchObject({
      status: 'accepted',
      id: report.runId,
    });
    expect(cli('validate', 'fixtures/imports/invalid.json').status).toBe(2);
    expect(cli('apply', 'fixtures/imports/unknown-reference.json').status).toBe(
      3,
    );
  });
  it('blocks unknown references, duplicates and invalid merged match states', async () => {
    await initial();
    const before = await snapshot(false);
    const unknown = await applyImport(
      db,
      await readImportFile('fixtures/imports/unknown-reference.json'),
    );
    expect(unknown.status).toBe('blocked');
    expect(unknown.errors.some((e) => e.code === 'unknown-reference')).toBe(
      true,
    );
    const duplicate = patch([matchPatch({}), matchPatch({})]);
    expect(
      (await applyImport(db, duplicate)).errors.some(
        (e) => e.code === 'duplicate-record',
      ),
    ).toBe(true);
    expect(
      (await applyImport(db, patch([matchPatch({ status: 'pending' })])))
        .status,
    ).toBe('blocked');
    expect(await snapshot(false)).toEqual(before);
    expect((await getImportResult(db, 'demo-a', unknown.runId!))!.status).toBe(
      'failed',
    );
  });
  it('detects an opponent duplicate with another external match key', async () => {
    await initial();
    const existing = a.records.find((r) => r.type === 'match')!;
    const report = await applyImport(
      db,
      patch([
        {
          ...existing,
          externalId: 'accidental-duplicate',
          targetId: undefined,
        },
      ]),
    );
    expect(report.status).toBe('blocked');
    expect(report.errors.some((e) => e.code === 'duplicate-match')).toBe(true);
    expect(await db.select().from(s.matches)).toHaveLength(5);
  });
  it('retains discrepant published values and reports them without correcting the source', async () => {
    await initial();
    const result = await applyImport(
      db,
      await readImportFile('fixtures/imports/discrepant-standing.json'),
    );
    expect(result.status).toBe('applied');
    expect(result.warnings.some((w) => w.code === 'published-differs')).toBe(
      true,
    );
    expect(result.discrepancies.flatMap((d) => d.differences)).toContainEqual(
      expect.objectContaining({
        field: 'goalsFor',
        published: 7,
        calculated: 0,
      }),
    );
    const [saved] = await db
      .select()
      .from(s.standingRows)
      .where(eq(s.standingRows.id, result.changes[0]!.id));
    expect(saved!.goalsFor).toBe(7);
  });
  it('rolls back earlier writes when PostgreSQL rejects a later record', async () => {
    await initial();
    const before = await snapshot(false);
    const allBefore = await snapshot();
    await connection!.pool.query(
      "CREATE FUNCTION force_import_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.home_goals=13 THEN RAISE EXCEPTION 'Deliberate transactional test'; END IF; RETURN NEW; END; $$",
    );
    await connection!.pool.query(
      'CREATE TRIGGER force_import_failure BEFORE UPDATE ON matches FOR EACH ROW EXECUTE FUNCTION force_import_failure()',
    );
    try {
      const team = a.records.find((r) => r.type === 'team')!;
      const result = await applyImport(
        db,
        patch([
          { ...team, data: { name: 'This must roll back' } },
          matchPatch({ result: { homeGoals: 13, awayGoals: 0 } }),
        ]),
      );
      expect(result.status).toBe('failed');
      expect(
        result.errors.some((e) => e.code === 'transaction-rolled-back'),
      ).toBe(true);
      expect(await snapshot(false)).toEqual(before);
      const allAfter = await snapshot();
      const withoutAttempts = (value: Record<string, unknown>) =>
        Object.fromEntries(
          Object.entries(value).filter(([name]) => name !== 'import_runs'),
        );
      expect(withoutAttempts(allAfter)).toEqual(withoutAttempts(allBefore));
      expect((await getImportResult(db, 'demo-a', result.runId!))!.status).toBe(
        'failed',
      );
    } finally {
      await connection!.pool.query(
        'DROP TRIGGER force_import_failure ON matches',
      );
      await connection!.pool.query('DROP FUNCTION force_import_failure()');
    }
  });
  it('does not relabel an existing synthetic organization through a new source', async () => {
    await initial();
    const before = await snapshot(false);
    const mixed = importSchema.parse({
      ...a,
      organization: {
        ...a.organization,
        data: { ...a.organization.data, dataKind: 'official' },
      },
      source: {
        ...a.source,
        key: 'different-official-source',
        dataKind: 'official',
        permission: 'authorized',
        authorizationReference:
          'Synthetic test declaration, not a real authorization',
      },
    });
    const result = await applyImport(db, mixed);
    expect(result.status).toBe('blocked');
    expect(result.errors.some((e) => e.code === 'data-kind-mismatch')).toBe(
      true,
    );
    expect(await snapshot(false)).toEqual(before);
  });
  it('rejects invalid files and unauthorized source declarations without sports writes', async () => {
    const before = await snapshot();
    await expect(applyImport(db, { ...a, version: 9 })).rejects.toThrow();
    const unauthorized = importSchema.parse({
      ...a,
      organization: {
        ...a.organization,
        data: { ...a.organization.data, dataKind: 'official' },
      },
      source: { ...a.source, dataKind: 'official', permission: 'pending' },
    });
    expect(
      (await applyImport(db, unauthorized)).errors.some(
        (e) => e.code === 'source-not-authorized',
      ),
    ).toBe(true);
    expect(await snapshot()).toEqual(before);
  });
});
