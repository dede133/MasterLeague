import { randomBytes } from 'node:crypto';
import { and, eq, getTableName, is } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, type Database } from '../../src/db/client';
import * as s from '../../src/db/schema';
import { createFixtures, fixtureId } from '../../src/db/fixtures';
import { seedDatabase } from '../../src/db/seed';
import { getSportsSummary } from '../../src/db/sports';
import { loadPortal } from '../../src/db/portal';
import { scorerRows, scorerScopes } from '../../src/application/scorers-view';
import {
  fixtureSelection,
  standingsScopes,
} from '../../src/application/sports-view';
import { createRepresentativeDemo } from '../../src/adapters/representative-synthetic';
import { applyImport, previewImport } from '../../src/modules/imports/engine';
import {
  getOrganizationCatalog,
  listOrganizations,
} from '../../src/db/catalog';

const fixtures = createFixtures();
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
let admin: Pool | undefined;
let connection: ReturnType<typeof createDatabase> | undefined;
let db: Database;
let created = false;
const databaseName = `football_b01_test_${randomBytes(6).toString('hex')}`;

function pgCode(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  if ('code' in error && typeof error.code === 'string') return error.code;
  return pgCode(error.cause);
}
async function rejectsConstraint(
  code: string,
  action: (tx: Transaction) => Promise<unknown>,
) {
  try {
    await db.transaction(async (tx) => {
      await action(tx);
      throw new Error('Constraint did not reject input'); // always rolls back even if broken
    });
    throw new Error('Unreachable');
  } catch (error) {
    expect(pgCode(error)).toBe(code);
  }
}

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL)
    throw new Error(
      'TEST_DATABASE_URL is required; database tests are not silently skipped',
    );
  const url = new URL(process.env.TEST_DATABASE_URL);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    throw new Error('Database tests require a local PostgreSQL instance');
  if (!/^football_b01_test_[0-9a-f]{12}$/.test(databaseName))
    throw new Error('Unsafe test database name');
  admin = new Pool({ connectionString: url.toString(), max: 1 });
  await admin.query(`CREATE DATABASE "${databaseName}"`);
  created = true;
  url.pathname = `/${databaseName}`;
  connection = createDatabase(url.toString());
  db = connection.db;
  await migrate(db, { migrationsFolder: './drizzle' });
  await seedDatabase(db, fixtures);
});

afterAll(async () => {
  try {
    if (connection) await connection.pool.end();
    // Drop only the exact database created by this run, never the configured database.
    if (
      created &&
      admin &&
      /^football_b01_test_[0-9a-f]{12}$/.test(databaseName)
    )
      await admin.query(`DROP DATABASE "${databaseName}"`);
  } finally {
    if (admin) await admin.end();
  }
});

describe('real PostgreSQL migration and seed', () => {
  it('B03 reads sporting rows and provenance without leaking another organization or stage', async () => {
    const data = await getSportsSummary(db, fixtureId('demo-a'), [
      fixtureId('a-stage-1'),
    ]);
    expect(data.matches).toHaveLength(3);
    expect(data.participants.map((p) => p.name).sort()).toEqual([
      'Azul demo',
      'Rojo demo',
      'Verde demo',
    ]);
    expect(data.snapshots).toHaveLength(1);
    expect(data.snapshots[0]!.rows).toHaveLength(3);
    const scoreless = data.matches.find(
      ({ match }) => match.status === 'pending',
    )!;
    expect(scoreless.match.homeGoals).toBeNull();
    expect(scoreless.match.scheduledDate).toBeNull();
    const drawn = data.matches.find(
      ({ match }) => match.id === fixtureId('a-m1'),
    )!;
    expect(drawn.match.homeGoals).toBe(0);
    expect(drawn.resultLocator).toBe('a-m1/result');
    expect(drawn.sourceKind).toBe('synthetic');
    expect(
      (await getSportsSummary(db, fixtureId('demo-a'), [fixtureId('b-groups')]))
        .matches,
    ).toHaveLength(0);
    expect(
      (
        await getSportsSummary(db, fixtureId('demo-b'), [
          fixtureId('a-stage-1'),
        ])
      ).snapshots,
    ).toHaveLength(0);
  });
  it('creates the schema from the original migration files and applies migrations again safely', async () => {
    await migrate(db, { migrationsFolder: './drizzle' });
    expect(await listOrganizations(db)).toHaveLength(2);
    const version = await connection!.pool.query<{ server_version: string }>(
      'SHOW server_version',
    );
    expect(version.rows[0]!.server_version).toMatch(/^18\./);
  });
  it('seeds all tables twice without duplicates or replacing source discrepancies', async () => {
    const tables = Object.values(s)
      .filter((value) => is(value, PgTable))
      .map((table) => getTableName(table))
      .sort();
    const counts = async () =>
      Promise.all(
        tables.map(async (table) => {
          if (!/^[a-z_]+$/.test(table))
            throw new Error('Unsafe table identifier');
          const result = await connection!.pool.query<{ count: string }>(
            `SELECT count(*) FROM "${table}"`,
          );
          return [table, result.rows[0]!.count];
        }),
      );
    const before = await counts();
    await seedDatabase(db, fixtures);
    expect(await counts()).toEqual(before);
    expect(await db.select().from(s.matches)).toHaveLength(11);
    const rows = await db
      .select()
      .from(s.standingRows)
      .where(
        eq(
          s.standingRows.id,
          fixtureId(
            `standing:${fixtureId(`participant:${fixtureId('a-stage-1')}:a-team-1`)}`,
          ),
        ),
      );
    expect(rows[0]!.goalsFor).toBe(1); // retained published synthetic source, calculated GF is 0
  });
  it('retains explicit nulls, a real 0-0, postponed/cancelled fixtures and ranking aggregates', async () => {
    const [draw] = await db
      .select()
      .from(s.matches)
      .where(eq(s.matches.id, fixtureId('a-m1')));
    expect(draw).toMatchObject({
      status: 'finished',
      homeGoals: 0,
      awayGoals: 0,
    });
    const [pending] = await db
      .select()
      .from(s.matches)
      .where(eq(s.matches.id, fixtureId('a-m3')));
    expect(pending).toMatchObject({
      status: 'pending',
      homeGoals: null,
      awayGoals: null,
      scheduledDate: null,
      scheduledTime: null,
      pitchId: null,
    });
    const [postponed] = await db
      .select()
      .from(s.matches)
      .where(eq(s.matches.id, fixtureId('b-m5')));
    const [cancelled] = await db
      .select()
      .from(s.matches)
      .where(eq(s.matches.id, fixtureId('b-m6')));
    expect(postponed!.status).toBe('postponed');
    expect(cancelled!.status).toBe('cancelled');
    expect(await db.select().from(s.byes)).toHaveLength(6);
    expect(await db.select().from(s.scorerRows)).toHaveLength(2);
  });
  it('reuses one team identity across two seasons', async () => {
    const registrations = await db
      .select({ teamId: s.entries.teamId, seasonId: s.competitions.seasonId })
      .from(s.entries)
      .innerJoin(
        s.competitions,
        and(
          eq(s.entries.competitionId, s.competitions.id),
          eq(s.entries.organizationId, s.competitions.organizationId),
        ),
      )
      .where(
        and(
          eq(s.entries.organizationId, fixtureId('demo-b')),
          eq(s.entries.teamId, fixtureId('b-team-1')),
        ),
      );
    expect(registrations).toHaveLength(2);
    expect(new Set(registrations.map((r) => r.seasonId)).size).toBe(2);
    expect(new Set(registrations.map((r) => r.teamId)).size).toBe(1);
  });
});

describe('organization and hierarchy isolation', () => {
  it('queries each organization without leaking a foreign season or competition', async () => {
    const a = await getOrganizationCatalog(db, 'demo-a');
    expect(a!.divisions).toHaveLength(2);
    expect(a!.seasons).toHaveLength(1);
    const b = await getOrganizationCatalog(db, 'demo-b');
    expect(b!.divisions).toHaveLength(0);
    expect(b!.stages).toHaveLength(2);
    expect(b!.groups).toHaveLength(2);
    expect(b!.seasons).toHaveLength(2);
    const foreignSeason = await getOrganizationCatalog(
      db,
      'demo-a',
      fixtureId('b-2098'),
    );
    expect(foreignSeason!.selectedSeason).toBeNull();
    expect(foreignSeason!.competitions).toEqual([]);
    const foreignCompetition = await getOrganizationCatalog(
      db,
      'demo-a',
      fixtureId('a-2099'),
      fixtureId('torneo-b'),
    );
    expect(foreignCompetition!.selectedCompetition).toBeNull();
    expect(foreignCompetition!.stages).toEqual([]);
    expect(await getOrganizationCatalog(db, 'missing')).toBeNull();
  });
  it('rejects a team from another organization in a competition', async () => {
    await rejectsConstraint('23503', async (tx) =>
      tx.insert(s.entries).values({
        ...fixtures.entries[0]!,
        id: fixtureId('bad-entry'),
        teamId: fixtureId('b-team-1'),
      }),
    );
  });
  it('rejects a competition linked to a foreign season', async () => {
    await rejectsConstraint('23503', async (tx) =>
      tx.insert(s.competitions).values({
        ...fixtures.competitions[0]!,
        id: fixtureId('bad-comp'),
        slug: 'bad',
        seasonId: fixtureId('b-2098'),
      }),
    );
  });
  it('rejects a stage linked to another organization/division', async () => {
    await rejectsConstraint('23503', async (tx) =>
      tx.insert(s.stages).values({
        ...fixtures.stages[2]!,
        id: fixtureId('bad-stage'),
        divisionId: fixtureId('a-div-1'),
      }),
    );
  });
  it('rejects a participant from another phase in a match', async () => {
    await rejectsConstraint('23503', async (tx) =>
      tx
        .update(s.matches)
        .set({
          homeParticipantId: fixtures.stageEntries.find(
            (p) => p.stageId === fixtureId('a-stage-2'),
          )!.id,
        })
        .where(eq(s.matches.id, fixtureId('a-m1'))),
    );
  });
  it('rejects a round from another phase', async () => {
    await rejectsConstraint('23503', async (tx) =>
      tx
        .update(s.matches)
        .set({
          roundId: fixtures.rounds.find(
            (r) => r.stageId === fixtureId('a-stage-2'),
          )!.id,
        })
        .where(eq(s.matches.id, fixtureId('a-m1'))),
    );
  });
  it('rejects a field or source evidence from another organization', async () => {
    await rejectsConstraint('23503', async (tx) =>
      tx
        .update(s.matches)
        .set({ pitchId: fixtures.pitches[1]!.id })
        .where(eq(s.matches.id, fixtureId('a-m1'))),
    );
    await rejectsConstraint('23503', async (tx) =>
      tx
        .update(s.matches)
        .set({
          resultEvidenceId: fixtures.evidence.find(
            (e) => e.organizationId === fixtureId('demo-b'),
          )!.id,
        })
        .where(eq(s.matches.id, fixtureId('a-m1'))),
    );
  });
  it('rejects a cross-group match, including a null group that would bypass a simple nullable FK', async () => {
    await rejectsConstraint('23503', async (tx) =>
      tx
        .update(s.matches)
        .set({
          homeParticipantId: fixtures.stageEntries.find(
            (p) => p.groupId === fixtureId('b-group-2'),
          )!.id,
        })
        .where(eq(s.matches.id, fixtureId('b-m1'))),
    );
    await rejectsConstraint('23503', async (tx) =>
      tx
        .update(s.matches)
        .set({ groupId: null })
        .where(eq(s.matches.id, fixtureId('b-m1'))),
    );
  });
});

describe('database integrity', () => {
  it('rejects a finished result without both goals, or a marker score on a pending match', async () => {
    await rejectsConstraint('23514', async (tx) =>
      tx
        .update(s.matches)
        .set({ awayGoals: null })
        .where(eq(s.matches.id, fixtureId('a-m1'))),
    );
    await rejectsConstraint('23514', async (tx) =>
      tx
        .update(s.matches)
        .set({ homeGoals: 0, awayGoals: 0 })
        .where(eq(s.matches.id, fixtureId('a-m3'))),
    );
  });
  it('rejects negative scores and self matches', async () => {
    await rejectsConstraint('23514', async (tx) =>
      tx
        .update(s.matches)
        .set({ homeGoals: -1 })
        .where(eq(s.matches.id, fixtureId('a-m1'))),
    );
    await rejectsConstraint('23514', async (tx) =>
      tx
        .update(s.matches)
        .set({ awayParticipantId: fixtures.matches[0]!.homeParticipantId })
        .where(eq(s.matches.id, fixtureId('a-m1'))),
    );
  });
  it('rejects duplicated identity and duplicated round order', async () => {
    await rejectsConstraint('23505', async (tx) =>
      tx.insert(s.matches).values(fixtures.matches[0]!),
    );
    await rejectsConstraint('23505', async (tx) =>
      tx
        .insert(s.rounds)
        .values({ ...fixtures.rounds[0]!, id: fixtureId('bad-round') }),
    );
  });
  it('rejects a bye for a team already scheduled in the same round', async () => {
    await rejectsConstraint('23514', async (tx) =>
      tx.insert(s.byes).values({
        ...fixtures.byes[0]!,
        id: fixtureId('bad-bye'),
        participantId: fixtures.matches[0]!.homeParticipantId!,
      }),
    );
  });
  it('rejects changing a fixture into a bye conflict', async () => {
    await rejectsConstraint('23514', async (tx) =>
      tx
        .update(s.matches)
        .set({ homeParticipantId: fixtures.byes[0]!.participantId })
        .where(eq(s.matches.id, fixtureId('a-m1'))),
    );
  });
  it('requires evidence for a points adjustment', async () => {
    await rejectsConstraint('23503', async (tx) =>
      tx.insert(s.pointAdjustments).values({
        ...fixtures.pointAdjustments[0]!,
        id: fixtureId('bad-adjustment'),
        evidenceId: fixtureId('missing-evidence'),
      }),
    );
  });
  it('rejects a standings row in a scorer snapshot', async () => {
    await rejectsConstraint('23514', async (tx) =>
      tx.insert(s.standingRows).values({
        ...fixtures.standingRows[0]!,
        id: fixtureId('bad-standing'),
        snapshotId: fixtureId('a-scorers'),
      }),
    );
  });
  it('protects used groups and populated ranking types against later inconsistent updates', async () => {
    await rejectsConstraint('23514', async (tx) =>
      tx
        .update(s.stageEntries)
        .set({ groupId: fixtureId('b-group-2') })
        .where(
          eq(
            s.stageEntries.id,
            fixtures.matches.find((m) => m.id === fixtureId('b-m1'))!
              .homeParticipantId!,
          ),
        ),
    );
    await rejectsConstraint('23514', async (tx) =>
      tx
        .update(s.rankingSnapshots)
        .set({ kind: 'scorers' })
        .where(eq(s.rankingSnapshots.id, fixtureId('a-standings'))),
    );
  });
});

describe('B03.1 representative import on real PostgreSQL', () => {
  it('imports reproducibly, preserves both original organizations and reads the full second division', async () => {
    const originalOrganizations = [fixtureId('demo-a'), fixtureId('demo-b')];
    const tables = Object.values(s)
      .filter((value) => is(value, PgTable))
      .map((table) => getTableName(table))
      .sort();
    const originalSnapshot = async () =>
      Object.fromEntries(
        await Promise.all(
          tables.map(async (table) => {
            if (!/^[a-z_]+$/.test(table))
              throw new Error('Unsafe table identifier');
            const column = table === 'organizations' ? 'id' : 'organization_id';
            const result = await connection!.pool.query<{ row: unknown }>(
              `SELECT to_jsonb(t) AS row FROM "${table}" t WHERE ${column} = ANY($1::uuid[]) ORDER BY id`,
              [originalOrganizations],
            );
            return [table, result.rows.map((r) => r.row)];
          }),
        ),
      );
    const before = await originalSnapshot();
    const { file } = createRepresentativeDemo();
    const preview = await previewImport(db, file);
    expect(preview.errors).toEqual([]);
    expect(preview.created).toBe(552);
    expect(await listOrganizations(db)).toHaveLength(2);
    const applied = await applyImport(db, file);
    expect(applied.errors).toEqual([]);
    expect(applied.status).toBe('applied');
    expect(await listOrganizations(db)).toHaveLength(3);
    const repeated = await applyImport(db, file);
    expect(repeated.status).toBe('unchanged');
    expect(repeated.runId).toBe(applied.runId);
    expect(repeated.created).toBe(0);
    expect(repeated.updated).toBe(0);
    expect(await originalSnapshot()).toEqual(before);
    const catalog = (await getOrganizationCatalog(db, file.organization.slug))!;
    const league = catalog.competitions.find((c) => c.slug === 'liga')!;
    const scoped = (await getOrganizationCatalog(
      db,
      file.organization.slug,
      catalog.selectedSeason!.id,
      league.id,
    ))!;
    const division = scoped.divisions.find((d) => d.slug === 'segunda')!;
    const stage = scoped.stages.find((p) => p.divisionId === division.id)!;
    const summary = await getSportsSummary(db, catalog.organization.id, [
      stage.id,
    ]);
    expect(summary.matches).toHaveLength(110);
    expect(summary.participants).toHaveLength(11);
    expect(summary.snapshots[0]!.rows).toHaveLength(11);
    expect(
      summary.matches.filter(({ match }) => match.status === 'finished'),
    ).toHaveLength(42);
    expect(
      summary.matches.filter(({ match }) => match.status === 'postponed'),
    ).toHaveLength(3);
    expect(
      summary.snapshots[0]!.rows.reduce((total, row) => total + row.played!, 0),
    ).toBe(84);
    expect(
      summary.snapshots[0]!.rows.reduce(
        (total, row) => total + row.goalsFor!,
        0,
      ),
    ).toBe(
      summary.snapshots[0]!.rows.reduce(
        (total, row) => total + row.goalsAgainst!,
        0,
      ),
    );
    expect(
      (await getSportsSummary(db, fixtureId('demo-a'), [stage.id])).matches,
    ).toHaveLength(0);
  }, 60000);
});

describe('B04 scoped sports pages on PostgreSQL', () => {
  it('reads one context, complete round-robin fixtures, byes and comparable published values', async () => {
    const home = (await loadPortal(
      'liga-del-parque',
      ['2026-27', 'liga'],
      db,
    ))!;
    const division = home.divisions.find((d) => d.slug === 'segunda')!;
    const stage = home.stages.find((s) => s.divisionId === division.id)!;
    const data = (await loadPortal(
      'liga-del-parque',
      ['2026-27', 'liga', stage.id],
      db,
    ))!;
    expect(data.sports.rounds).toHaveLength(22);
    expect(data.sports.matches).toHaveLength(110);
    expect(data.sports.byes).toHaveLength(22);
    expect(data.sports.participants).toHaveLength(11);
    expect(
      data.sports.matches.every(
        (m) =>
          m.match.organizationId === data.catalog.organization.id &&
          m.match.stageId === stage.id,
      ),
    ).toBe(true);
    const team = data.sports.participants[0]!.teamId;
    const season = fixtureSelection(data, 'calendario', {
      jornada: 'todas',
      equipo: team,
    });
    expect(season.rounds.flatMap((r) => r.matches)).toHaveLength(20);
    expect(season.rounds.flatMap((r) => r.byes)).toHaveLength(2);
    const table = standingsScopes(data)[0]!;
    expect(table.calculated!.rows).toHaveLength(11);
    expect(table.calculated!.rows.reduce((sum, r) => sum + r.played, 0)).toBe(
      84,
    );
    expect(table.comparison!.differences).toEqual([]);
    expect(table.calculated!.provisionalReasons).toContain(
      'unfinished-matches-within-cutoff',
    );
    expect(
      await loadPortal('demo-a', ['a-2099', 'liga-a', stage.id], db),
    ).toBeNull();
  });
  it('retains the original discrepancy, adjustment, zero score, alternative rules and separate groups', async () => {
    const a = (await loadPortal(
      'demo-a',
      ['a-2099', 'liga-a', fixtureId('a-stage-1')],
      db,
    ))!;
    const table = standingsScopes(a)[0]!;
    expect(table.comparison!.differences).toContainEqual(
      expect.objectContaining({
        field: 'goalsFor',
        published: 1,
        calculated: 0,
      }),
    );
    expect(a.sports.adjustments[0]!.adjustment.points).toBe(-1);
    const zero = fixtureSelection(a, 'resultados', {
      jornada: a.sports.rounds[0]!.id,
    }).rounds[0]!.matches[0]!.match;
    expect([zero.status, zero.homeGoals, zero.awayGoals]).toEqual([
      'finished',
      0,
      0,
    ]);
    const b = (await loadPortal('demo-b', ['b-2099', 'liga-b'], db))!;
    expect(
      Math.max(...standingsScopes(b)[0]!.calculated!.rows.map((r) => r.points)),
    ).toBe(4);
    const groups = (await loadPortal(
      'demo-b',
      ['b-2098', 'torneo-b', fixtureId('b-groups')],
      db,
    ))!;
    expect(standingsScopes(groups).map((g) => g.participants.length)).toEqual([
      2, 2,
    ]);
    const north = (await loadPortal(
      'demo-b',
      ['b-2098', 'torneo-b', fixtureId('b-groups'), fixtureId('b-group-1')],
      db,
    ))!;
    expect(north.sports.matches).toHaveLength(1);
    expect(
      north.sports.participants.every(
        (p) => p.groupId === fixtureId('b-group-1'),
      ),
    ).toBe(true);
    const knockout = (await loadPortal(
      'demo-b',
      ['b-2098', 'torneo-b', fixtureId('b-knockout')],
      db,
    ))!;
    expect(standingsScopes(knockout)[0]!.calculated).toBeNull();
  });
  it('counts a postponed match finished later in its original sporting round and flags publication timing', async () => {
    const home = (await loadPortal(
      'liga-del-parque',
      ['2026-27', 'liga'],
      db,
    ))!;
    const stage = home.stages.find(
      (s) =>
        s.divisionId === home.divisions.find((d) => d.slug === 'segunda')!.id,
    )!;
    const context = ['2026-27', 'liga', stage.id];
    const before = (await loadPortal('liga-del-parque', context, db))!;
    const postponed = before.sports.matches.find(
      (m) => m.match.status === 'postponed' && m.roundOrder === 9,
    )!;
    // Mutations are confined to this randomly named test database, dropped in afterAll.
    await db
      .update(s.matches)
      .set({
        status: 'finished',
        scheduledDate: '2026-12-15',
        homeGoals: 2,
        awayGoals: 2,
        resultEvidenceId: postponed.match.evidenceId,
      })
      .where(eq(s.matches.id, postponed.match.id));
    const updated = (await loadPortal('liga-del-parque', context, db))!;
    const original = fixtureSelection(updated, 'resultados', {
      jornada: postponed.match.roundId,
    }).rounds[0]!;
    expect(original.round.order).toBe(9);
    expect(
      original.matches.filter((m) => m.match.status === 'finished'),
    ).toHaveLength(5);
    expect(
      standingsScopes(updated)[0]!.calculated!.rows.reduce(
        (sum, r) => sum + r.played,
        0,
      ),
    ).toBe(86);
    expect(
      standingsScopes(updated)[0]!.comparison!.differences.length,
    ).toBeGreaterThan(0);
    // A known publication earlier than observed results cannot conclusively validate that difference.
    await db
      .update(s.rankingSnapshots)
      .set({ publishedAt: new Date('2026-01-01T00:00:00Z') })
      .where(
        eq(s.rankingSnapshots.id, updated.sports.snapshots[0]!.snapshot.id),
      );
    expect(
      standingsScopes((await loadPortal('liga-del-parque', context, db))!)[0]!
        .newerResults,
    ).toBe(true);
  });
});

describe('B05 accumulated scorer rankings on PostgreSQL', () => {
  it('uses the same reader for three divisions and selects the latest partial publication without merging history', async () => {
    const home = (await loadPortal(
      'liga-del-parque',
      ['2026-27', 'liga'],
      db,
    ))!;
    for (const [slug, count, rounds, games] of [
      ['primera', 24, 14, 56],
      ['segunda', 33, 22, 110],
      ['tercera', 12, 14, 56],
    ] as const) {
      const division = home.divisions.find((d) => d.slug === slug)!;
      const stage = home.stages.find((s) => s.divisionId === division.id)!;
      const data = (await loadPortal(
        'liga-del-parque',
        ['2026-27', 'liga', stage.id],
        db,
      ))!;
      const scope = scorerScopes(data)[0]!;
      expect(scope.record!.rows).toHaveLength(count);
      expect(data.sports.rounds).toHaveLength(rounds);
      expect(data.sports.matches).toHaveLength(games);
      expect(
        scope.record!.rows.every(
          ({ row }) =>
            row.organizationId === home.catalog.organization.id &&
            row.stageId === stage.id,
        ),
      ).toBe(true);
      if (slug === 'tercera') {
        expect(
          data.sports.scorers.map((r) => r.rows.length).sort((a, b) => a - b),
        ).toEqual([12, 24]);
        expect(
          new Set(scope.record!.rows.map(({ row }) => row.participantId)).size,
        ).toBe(6);
      }
      for (const participant of data.sports.participants) {
        const sum = scope
          .record!.rows.filter(
            ({ row }) => row.participantId === participant.id,
          )
          .reduce((total, { row }) => total + row.goals, 0);
        const publishedTeamGoals = data.sports.snapshots[0]!.rows.find(
          (r) => r.participantId === participant.id,
        )!.goalsFor!;
        expect(sum).toBeLessThanOrEqual(publishedTeamGoals);
      }
    }
  });
  it('preserves both homonyms, ranks while filtering, unknown positions and row evidence', async () => {
    const home = (await loadPortal(
      'liga-del-parque',
      ['2026-27', 'liga'],
      db,
    ))!;
    const stage = home.stages.find(
      (s) =>
        s.divisionId === home.divisions.find((d) => d.slug === 'segunda')!.id,
    )!;
    const data = (await loadPortal(
      'liga-del-parque',
      ['2026-27', 'liga', stage.id],
      db,
    ))!;
    const record = scorerScopes(data)[0]!.record!;
    const names = scorerRows(
      record,
      { buscar: 'alex cerezo' },
      data.sports.participants,
    ).rows;
    expect(names).toHaveLength(2);
    expect(new Set(names.map(({ row }) => row.sourcePlayerKey)).size).toBe(2);
    const item = names[1]!;
    const team = data.sports.participants.find(
      (p) => p.id === item.row.participantId,
    )!.teamId;
    expect(
      scorerRows(
        record,
        { equipo: team, buscar: 'alex cerezo' },
        data.sports.participants,
      ).rows.map((r) => r.position),
    ).toEqual([item.position]);
    expect(record.rows.filter(({ row }) => row.rank === null)).toHaveLength(1);
    expect(
      record.rows.every(
        (r) =>
          r.locator && r.source && r.observedAt && r.sourceKind === 'synthetic',
      ),
    ).toBe(true);
    expect(
      await loadPortal('demo-a', ['a-2099', 'liga-a', stage.id], db),
    ).toBeNull();
  });
  it('keeps A ties, scopes without individuals and other seasons isolated', async () => {
    const a = (await loadPortal(
      'demo-a',
      ['a-2099', 'liga-a', fixtureId('a-stage-1')],
      db,
    ))!;
    expect(
      scorerRows(
        scorerScopes(a)[0]!.record!,
        {},
        a.sports.participants,
      ).rows.map((r) => r.position),
    ).toEqual([1, 1]);
    const b = (await loadPortal(
      'demo-b',
      ['b-2098', 'torneo-b', fixtureId('b-groups'), fixtureId('b-group-1')],
      db,
    ))!;
    expect(b.sports.scorers).toHaveLength(0);
    expect(scorerScopes(b)[0]!.record).toBeUndefined();
    const nextSeason = (await loadPortal('demo-b', ['b-2099', 'liga-b'], db))!;
    expect(nextSeason.sports.scorers).toHaveLength(0);
    const cup = (await loadPortal('liga-del-parque', ['2026-27', 'copa'], db))!;
    expect(cup.sports.scorers).toHaveLength(0);
  });
});
