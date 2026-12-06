import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { Pool } from 'pg';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { eq, sql } from 'drizzle-orm';
import { createDatabase } from '../../src/db/client';
import { seedDatabase } from '../../src/db/seed';
import { createFixtures } from '../../src/db/fixtures';
import { createRepresentativeDemo } from '../../src/adapters/representative-synthetic';
import {
  createB06Demo,
  createB06OrganizationExample,
} from '../../src/adapters/b06-synthetic';
import { applyImport, previewImport } from '../../src/modules/imports/engine';
import { importSchema } from '../../src/modules/imports/contract';
import { loadPortal } from '../../src/db/portal';
import { standingsScopes } from '../../src/application/sports-view';
import * as s from '../../src/db/schema';

const name = `football_b06_test_${randomBytes(6).toString('hex')}`;
let admin: Pool;
let connection: ReturnType<typeof createDatabase>;
let created = false;
const file = createB06Demo();
beforeAll(async () => {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    throw new Error('Local test database required');
  admin = new Pool({ connectionString: url.toString(), max: 1 });
  await admin.query(`CREATE DATABASE "${name}"`);
  created = true;
  url.pathname = `/${name}`;
  connection = createDatabase(url.toString());
  await migrate(connection.db, { migrationsFolder: './drizzle' });
  await seedDatabase(connection.db, createFixtures());
  expect(
    (await applyImport(connection.db, createRepresentativeDemo().file)).errors,
  ).toEqual([]);
  const extension = await applyImport(connection.db, file);
  expect(extension.errors).toEqual([]);
  expect(extension.created).toBe(46);
  for (const slug of ['demo-a', 'demo-b'] as const)
    expect(
      (await applyImport(connection.db, createB06OrganizationExample(slug)))
        .errors,
    ).toEqual([]);
});
afterAll(async () => {
  await connection?.pool.end();
  if (created && /^football_b06_test_[a-f0-9]{12}$/.test(name))
    await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);
  await admin?.end();
});
const portal = () =>
  loadPortal('liga-del-parque', ['2026-27', 'copa'], connection.db).then(
    (d) => d!,
  );

it('upgrades B05 in place and preserves its leagues and source identities', async () => {
  const data = (await loadPortal(
    'liga-del-parque',
    ['2026-27', 'liga'],
    connection.db,
  ))!;
  expect(data.sports.matches).toHaveLength(222);
  expect(data.sports.scorers.flatMap((s) => s.rows)).toHaveLength(93);
  expect(data.sports.adjustments).toHaveLength(0);
});
it('reimports without changing rows, evidence or runs', async () => {
  const before = await connection.pool.query(
    'SELECT (SELECT count(*) FROM evidence) AS evidence, (SELECT count(*) FROM import_runs) AS runs',
  );
  const repeated = await applyImport(connection.db, file);
  expect(repeated.status).toBe('unchanged');
  expect(repeated.created + repeated.updated).toBe(0);
  expect(
    (
      await connection.pool.query(
        'SELECT (SELECT count(*) FROM evidence) AS evidence, (SELECT count(*) FROM import_runs) AS runs',
      )
    ).rows,
  ).toEqual(before.rows);
});
it('loads configured rounds, explicit qualifiers, penalties, postponed and unresolved slots', async () => {
  const data = await portal();
  expect(data.publications.ties).toHaveLength(7);
  expect(
    data.publications.ties.filter((t) => t.winnerParticipantId),
  ).toHaveLength(2);
  expect(
    data.sports.matches.some(
      ({ match }) => match.homePenalties === 4 && match.awayPenalties === 3,
    ),
  ).toBe(true);
  expect(
    data.sports.matches.some(({ match }) => match.status === 'postponed'),
  ).toBe(true);
  expect(
    data.sports.matches.some(
      ({ match }) =>
        match.homeSlot === 'Ganador semifinal A' &&
        match.homeParticipantId === null,
    ),
  ).toBe(true);
});
it('calculates each group independently and matches its published table', async () => {
  const scopes = standingsScopes(await portal()).filter(
    (s) => s.stage.kind === 'groups',
  );
  expect(scopes).toHaveLength(2);
  for (const scope of scopes) {
    expect(scope.participants).toHaveLength(4);
    expect(scope.calculated?.rows.reduce((n, r) => n + r.played, 0)).toBe(12);
    expect(scope.comparison?.differences).toEqual([]);
  }
});
it('loads documents, committee, recognitions, sanctions and optional contact with provenance', async () => {
  const data = (await loadPortal(
    'liga-del-parque',
    ['2026-27'],
    connection.db,
  ))!;
  expect(data.publications.documents).toHaveLength(4);
  expect(data.publications.bulletins).toHaveLength(3);
  expect(data.publications.recognitions).toHaveLength(2);
  expect(data.publications.sanctions).toHaveLength(3);
  expect(
    data.publications.documents.every(
      (d) => d.provenance?.kind === 'synthetic',
    ),
  ).toBe(true);
  expect(data.publications.information?.email).toBe(
    'contacto@liga-del-parque.example',
  );
  const cup = await portal();
  expect(cup.publications.sanctions).toHaveLength(2); // organization-wide + cup, no league sanction
});
it('keeps A and B isolated, including a documents-only disciplinary organization', async () => {
  for (const slug of ['demo-a', 'demo-b']) {
    const data = (await loadPortal(slug, [], connection.db))!;
    expect(data.publications.documents.map((d) => d.title)).toEqual([
      `Normativa propia de ${slug}`,
    ]);
    expect(data.publications.sanctions).toHaveLength(0);
    expect(data.publications.recognitions).toHaveLength(0);
    expect(data.publications.ties).toHaveLength(0);
    expect(data.publications.information?.email ?? null).toBe(
      slug === 'demo-b' ? 'oficina@demo-b.example' : null,
    );
  }
});
it('rejects a document from another organization in preview and SQL', async () => {
  const data = await portal();
  const other = (await loadPortal('demo-a', [], connection.db))!.publications
    .documents[0]!;
  const sanction = data.publications.sanctions.find((s) => s.competitionId)!;
  const bad = importSchema.parse({
    ...file,
    records: [
      {
        type: 'sanction',
        targetId: sanction.id,
        competition: { internalId: sanction.competitionId! },
        locator: 'test/cross-org',
        data: { document: { internalId: other.id } },
      },
    ],
  });
  expect(
    (await previewImport(connection.db, bad)).errors.map((e) => e.code),
  ).toContain('unknown-reference');
  await expect(
    connection.db
      .update(s.sanctions)
      .set({ documentId: other.id })
      .where(eq(s.sanctions.id, sanction.id)),
  ).rejects.toThrow();
});
it('rejects wrong competition for a round and a season outside the competition', async () => {
  const data = await portal();
  const league = (await loadPortal(
    'liga-del-parque',
    ['2026-27', 'liga'],
    connection.db,
  ))!;
  const sanction = data.publications.sanctions.find((s) => s.competitionId)!;
  await expect(
    connection.db.transaction(async (tx) => {
      await tx
        .update(s.sanctions)
        .set({ roundId: league.sports.rounds[0]!.id })
        .where(eq(s.sanctions.id, sanction.id));
    }),
  ).rejects.toThrow();
  await expect(
    connection.db.transaction(async (tx) => {
      const [season] = await tx
        .insert(s.seasons)
        .values({
          organizationId: sanction.organizationId,
          slug: 'other-test-season',
          label: 'Otra temporada sintética',
        })
        .returning();
      await tx
        .update(s.sanctions)
        .set({ seasonId: season!.id })
        .where(eq(s.sanctions.id, sanction.id));
    }),
  ).rejects.toThrow();
});
it('rejects unpaired penalties, duplicate legs and a qualifier outside its tie in SQL', async () => {
  const data = await portal();
  const match = data.sports.matches.find(
    ({ match }) => match.homePenalties !== null,
  )!.match;
  await expect(
    connection.db
      .update(s.matches)
      .set({ awayPenalties: null })
      .where(eq(s.matches.id, match.id)),
  ).rejects.toThrow();
  const tie = data.publications.ties.find((t) => t.expectedMatches === 2)!;
  const games = data.sports.matches.filter(
    ({ match }) => match.tieId === tie.id,
  );
  await expect(
    connection.db
      .update(s.matches)
      .set({ leg: games[0]!.match.leg })
      .where(eq(s.matches.id, games[1]!.match.id)),
  ).rejects.toThrow();
  await expect(
    connection.db.transaction(async (tx) => {
      await tx
        .update(s.ties)
        .set({ winnerParticipantId: match.homeParticipantId })
        .where(eq(s.ties.id, tie.id));
    }),
  ).rejects.toThrow();
});
it('applies a partial recognition correction with stable ID and preserves adjustments', async () => {
  const data = await portal();
  const recognition = data.publications.recognitions.find(
    (r) => r.value !== null,
  )!;
  const before = await connection.db.select().from(s.pointAdjustments);
  const patch = importSchema.parse({
    ...file,
    records: [
      {
        type: 'recognition',
        externalId: 'porteros',
        competition: { externalId: 'copa' },
        locator: 'test/correction',
        data: { value: '3' },
      },
    ],
  });
  expect((await applyImport(connection.db, patch)).errors).toEqual([]);
  expect(
    (
      await connection.db
        .select()
        .from(s.recognitions)
        .where(eq(s.recognitions.id, recognition.id))
    )[0]?.value,
  ).toBe('3');
  expect(await connection.db.select().from(s.pointAdjustments)).toEqual(before);
  expect((await applyImport(connection.db, patch)).status).toBe('unchanged');
  await connection.db.execute(sql`SELECT 1`);
});
