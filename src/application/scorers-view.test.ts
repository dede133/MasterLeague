import { describe, expect, it } from 'vitest';
import { scorerRows, searchName, type ScorerRanking } from './scorers-view';
import { validateSelection, splitSportsPath } from './sports-view';
import { createFixtures, fixtureId } from '../db/fixtures';
import type { PortalData } from '../db/portal';

const fixtures = createFixtures();
const snapshot = fixtures.rankingSnapshots.find((s) => s.kind === 'scorers')!;
const participants = fixtures.stageEntries
  .filter((p) => p.stageId === snapshot.stageId)
  .map((p) => ({
    ...p,
    groupId: p.groupId ?? null,
    teamId: fixtures.entries.find((e) => e.id === p.entryId)!.teamId,
    name: p.id,
  }));
function publication(): ScorerRanking {
  return {
    snapshot: {
      ...snapshot,
      groupId: null,
      publishedAt: null,
      throughRoundOrder: 2,
    },
    sourceKind: 'synthetic',
    source: 'fixture:test',
    locator: 'ranking',
    observedAt: new Date('2026-01-01'),
    rows: [
      {
        displayName: 'Álex Cerezo',
        rank: 1,
        goals: 8,
        participantId: participants[0]!.id,
        sourcePlayerKey: 'person-1',
      },
      {
        displayName: 'Álex Cerezo',
        rank: 2,
        goals: 8,
        participantId: participants[1]!.id,
        sourcePlayerKey: 'person-2',
      },
      {
        displayName: 'Alejandro de la Fuente del Olivar',
        rank: 9,
        goals: 4,
        participantId: participants[0]!.id,
        sourcePlayerKey: 'person-3',
      },
      {
        displayName: 'Nombre sin equipo',
        rank: null,
        goals: 0,
        participantId: null,
        sourcePlayerKey: null,
      },
    ].map((row, i) => ({
      row: {
        ...row,
        id: fixtureId(`scorer-test-${i}`),
        organizationId: snapshot.organizationId,
        stageId: snapshot.stageId,
        snapshotId: snapshot.id,
        evidenceId: snapshot.evidenceId,
      },
      sourceKind: 'synthetic',
      source: 'fixture:test',
      locator: `row/${i}`,
      observedAt: new Date('2026-01-01'),
    })),
  };
}
describe('published scorer rankings', () => {
  it('keeps published sporting positions and identities even for tied homonyms', () => {
    const record = publication();
    const before = structuredClone(record);
    expect(
      scorerRows(record, {}, participants).rows.map((r) => r.position),
    ).toEqual([1, 2, 9, null]);
    expect(
      scorerRows(record, {}, participants).rows.filter(
        (r) => r.row.displayName === 'Álex Cerezo',
      ),
    ).toHaveLength(2);
    expect(record).toEqual(before);
  });
  it('calculates competition ranks only within the publication, without overwriting published positions', () => {
    const record = publication();
    expect(
      scorerRows(record, { orden: 'goles' }, participants).rows.map(
        (r) => r.position,
      ),
    ).toEqual([1, 1, 3, 4]);
    expect(record.rows[2]!.row.rank).toBe(9);
  });
  it('filters a team and name together without renumbering either ordering', () => {
    const selection = { equipo: participants[0]!.teamId, buscar: 'fuente' };
    expect(
      scorerRows(publication(), selection, participants).rows.map(
        (r) => r.position,
      ),
    ).toEqual([9]);
    expect(
      scorerRows(
        publication(),
        { ...selection, orden: 'goles' },
        participants,
      ).rows.map((r) => r.position),
    ).toEqual([3]);
    expect(
      scorerRows(
        publication(),
        { equipo: participants[2]!.teamId },
        participants,
      ).rows,
    ).toEqual([]);
  });
  it('searches accent-insensitively and preserves duplicate names, unknown team and zero goals', () => {
    expect(searchName('ÁLEX')).toBe('alex');
    expect(
      scorerRows(publication(), { buscar: 'alex cerezo' }, participants).rows,
    ).toHaveLength(2);
    expect(
      scorerRows(publication(), { buscar: 'sin equipo' }, participants).rows[0]!
        .row.goals,
    ).toBe(0);
    expect(
      scorerRows(publication(), { buscar: 'no existe' }, participants).rows,
    ).toHaveLength(0);
  });
  it('does not merge separate team rows even if a source player key is shared', () => {
    const record = publication();
    record.rows[1]!.row.sourcePlayerKey = record.rows[0]!.row.sourcePlayerKey;
    const result = scorerRows(record, {}, participants);
    expect(result.rows).toHaveLength(4);
    expect(result.rows.slice(0, 2).map((r) => r.row.goals)).toEqual([8, 8]);
    expect(
      new Set(result.rows.slice(0, 2).map((r) => r.row.participantId)).size,
    ).toBe(2);
  });
  it('handles empty publications and defaults to explicitly calculated positions when none were published', () => {
    const record = publication();
    record.rows.forEach(({ row }) => (row.rank = null));
    expect(scorerRows(record, {}, participants).order).toBe('goles');
    expect(
      scorerRows(record, { orden: 'publicado' }, participants).rows.every(
        (r) => r.position === null,
      ),
    ).toBe(true);
    record.rows = [];
    expect(scorerRows(record, {}, participants)).toEqual({
      order: 'goles',
      total: 0,
      rows: [],
    });
  });
  it('validates URL search and ordering against the selected context', () => {
    const data = {
      sports: { participants, rounds: [] },
    } as unknown as PortalData;
    expect(splitSportsPath(['season', 'league', 'goleadores']).view).toBe(
      'goleadores',
    );
    expect(
      validateSelection(data, 'goleadores', {
        buscar: '  Álex  ',
        orden: 'goles',
        equipo: participants[0]!.teamId,
      }),
    ).toEqual({
      buscar: 'Álex',
      orden: 'goles',
      equipo: participants[0]!.teamId,
    });
    for (const query of [
      { buscar: ['a', 'b'] },
      { buscar: 'a'.repeat(101) },
      { orden: 'otro' },
      { jornada: 'todas' },
      { tabla: 'calculada' },
      { equipo: fixtureId('foreign') },
    ])
      expect(validateSelection(data, 'goleadores', query)).toBeNull();
    expect(
      validateSelection(data, 'calendario', { buscar: 'alex' }),
    ).toBeNull();
  });
});
