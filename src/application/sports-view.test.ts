import { describe, expect, it } from 'vitest';
import { createFixtures, fixtureId } from '../db/fixtures';
import type { PortalData } from '../db/portal';
import {
  fixtureSelection,
  initialRound,
  sportsHref,
  splitSportsPath,
  standingsForScope,
  validateSelection,
} from './sports-view';

// Materialize the persisted-read shape from the existing own fixture; no UI runtime imports this helper.
function dataFor(stageKey = 'a-stage-1'): PortalData {
  const f = createFixtures();
  const stage = f.stages.find((s) => s.id === fixtureId(stageKey))!;
  const organization = f.organizations.find(
    (o) => o.id === stage.organizationId,
  )!;
  const competitions = f.competitions.filter(
    (c) => c.organizationId === organization.id,
  );
  const competition = competitions.find((c) => c.id === stage.competitionId)!;
  const participants = f.stageEntries
    .filter((p) => p.stageId === stage.id)
    .map((p) => {
      const entry = f.entries.find((e) => e.id === p.entryId)!;
      return {
        ...p,
        teamId: entry.teamId,
        name: f.teams.find((t) => t.id === entry.teamId)!.name,
      };
    });
  const sports = {
    matches: f.matches
      .filter((m) => m.stageId === stage.id)
      .map((match) => ({
        match,
        round: f.rounds.find((r) => r.id === match.roundId)!.label,
        roundOrder: f.rounds.find((r) => r.id === match.roundId)!.order,
        pitch: null,
        sourceKind: 'synthetic',
        resultKind: match.status === 'finished' ? 'synthetic' : null,
        resultObservedAt: new Date('2099-01-01T00:00:00Z'),
        observedAt: new Date('2099-01-01T00:00:00Z'),
        source: 'fixture:test',
        locator: match.id,
      })),
    rounds: f.rounds.filter((r) => r.stageId === stage.id),
    participants,
    byes: f.byes
      .filter((b) => b.stageId === stage.id)
      .map((bye) => ({
        bye,
        source: 'fixture:test',
        locator: bye.id,
        observedAt: new Date('2099-01-01T00:00:00Z'),
      })),
    snapshots: f.rankingSnapshots
      .filter((s) => s.kind === 'standings' && s.stageId === stage.id)
      .map((snapshot) => ({
        snapshot,
        rows: f.standingRows.filter((r) => r.snapshotId === snapshot.id),
        sourceKind: 'synthetic',
        source: 'fixture:test',
        locator: snapshot.id,
        observedAt: new Date('2099-01-01T00:00:00Z'),
      })),
    adjustments: f.pointAdjustments
      .filter((a) => a.stageId === stage.id)
      .map((adjustment) => ({
        adjustment,
        sourceKind: 'synthetic',
        source: 'fixture:test',
        locator: adjustment.id,
        observedAt: new Date('2099-01-01T00:00:00Z'),
      })),
  };
  return {
    catalog: { organization, competitions },
    competition,
    stage,
    group: null,
    stages: f.stages.filter((s) => s.organizationId === organization.id),
    groups: f.groups.filter((g) => g.organizationId === organization.id),
    sports,
  } as unknown as PortalData;
}
describe('B04 context and sporting presentation services', () => {
  it('only treats a terminal view after season and competition as a route suffix', () => {
    expect(splitSportsPath(['season', 'calendario'])).toEqual({
      context: ['season', 'calendario'],
      view: 'resumen',
    });
    expect(
      splitSportsPath(['season', 'league', 'phase', 'calendario']),
    ).toEqual({ context: ['season', 'league', 'phase'], view: 'calendario' });
    expect(
      sportsHref('/o/a/s/c/p', 'resultados', {
        jornada: 'todas',
        equipo: fixtureId('a-team-1'),
      }),
    ).toContain('/resultados?jornada=todas&equipo=');
  });
  it('rejects invalid, duplicated, foreign-context or incompatible filter parameters', () => {
    const data = dataFor();
    expect(
      validateSelection(data, 'calendario', { jornada: 'bad' }),
    ).toBeNull();
    expect(
      validateSelection(data, 'calendario', { jornada: ['todas', 'todas'] }),
    ).toBeNull();
    expect(
      validateSelection(data, 'calendario', { equipo: fixtureId('b-team-1') }),
    ).toBeNull();
    expect(
      validateSelection(data, 'clasificacion', { jornada: 'todas' }),
    ).toBeNull();
    expect(
      validateSelection(data, 'resultados', { tabla: 'calculada' }),
    ).toBeNull();
    expect(
      validateSelection(data, 'calendario', { unexpected: 'value' }),
    ).toBeNull();
    expect(
      validateSelection(data, 'calendario', {
        equipo: fixtureId('a-team-1'),
        jornada: 'todas',
      }),
    ).not.toBeNull();
  });
  it('uses the upcoming calendar round and the last round with a confirmed score, including 0-0', () => {
    const data = dataFor();
    expect(initialRound(data.sports, 'calendario', '2026-12-04')!.order).toBe(
      3,
    );
    expect(initialRound(data.sports, 'resultados', '2026-12-04')!.order).toBe(
      2,
    );
    const first = fixtureSelection(data, 'resultados', {
      jornada: data.sports.rounds[0]!.id,
    });
    expect(first.previous).toBeNull();
    expect(first.next!.order).toBe(2);
    expect(first.rounds[0]!.matches[0]!.match.homeGoals).toBe(0);
  });
  it('keeps a team bye separate from matches and supports complete-team seasons and bounds', () => {
    const data = dataFor();
    const teamId = fixtureId('a-team-3');
    const first = fixtureSelection(data, 'calendario', {
      equipo: teamId,
      jornada: data.sports.rounds[0]!.id,
    });
    expect(first.rounds[0]!.matches).toHaveLength(0);
    expect(first.rounds[0]!.byes).toHaveLength(1);
    const all = fixtureSelection(data, 'calendario', {
      equipo: teamId,
      jornada: 'todas',
    });
    expect(all.rounds.flatMap((r) => r.matches)).toHaveLength(2);
    expect(all.rounds.flatMap((r) => r.byes)).toHaveLength(1);
    const last = fixtureSelection(data, 'calendario', {
      jornada: data.sports.rounds.at(-1)!.id,
    });
    expect(last.next).toBeNull();
  });
  it('preserves the original discrepancy and includes evidenced point adjustment', () => {
    const data = dataFor();
    const table = standingsForScope(data, data.stage!.id, null);
    expect(table.calculated!.throughRoundOrder).toBe(2);
    expect(table.calculated!.provisionalReasons).toContain(
      'unknown-tiebreakers',
    );
    expect(
      table.calculated!.rows.find(
        (r) =>
          r.participantId ===
          data.sports.participants.find((p) => p.name === 'Verde demo')!.id,
      )!.points,
    ).toBe(3);
    expect(table.comparison!.differences).toContainEqual(
      expect.objectContaining({
        field: 'goalsFor',
        published: 1,
        calculated: 0,
      }),
    );
    expect(
      table.published!.rows.find(
        (r) => r.goalsFor === 1 && r.goalsAgainst === 0,
      )!.goalsFor,
    ).toBe(1);
  });
  it('keeps the calculated table current when a published snapshot covers an earlier round', () => {
    const data = dataFor();
    data.sports.snapshots[0]!.snapshot.throughRoundOrder = 1;
    const table = standingsForScope(data, data.stage!.id, null);
    expect(table.calculated!.throughRoundOrder).toBe(2);
    expect(table.published!.snapshot.throughRoundOrder).toBe(1);
    expect(table.comparison!.sameCutoff).toBe(false);
    expect(table.comparison!.conclusive).toBe(false);
  });
  it('calculates without a publication, respects alternative points, and never applies league standings to knockout', () => {
    const data = dataFor('b-league');
    const table = standingsForScope(data, data.stage!.id, null);
    expect(table.published).toBeUndefined();
    expect(Math.max(...table.calculated!.rows.map((r) => r.points))).toBe(4);
    const knockout = dataFor('b-knockout');
    expect(
      standingsForScope(knockout, knockout.stage!.id, null).calculated,
    ).toBeNull();
  });
  it('handles an undisputed season with shared provisional positions, without treating pending games as scores', () => {
    const data = dataFor('b-league');
    for (const { match } of data.sports.matches) {
      match.status = 'pending';
      match.homeGoals = null;
      match.awayGoals = null;
    }
    const table = standingsForScope(data, data.stage!.id, null);
    expect(
      table.calculated!.rows.every(
        (r) => r.rank === 1 && r.played === 0 && r.points === 0,
      ),
    ).toBe(true);
    expect(table.calculated!.provisional).toBe(true);
  });
  it('keeps hypothetical official publications distinct and detects observations newer than publication', () => {
    const data = dataFor();
    data.catalog.organization.dataKind = 'official';
    data.sports.snapshots[0]!.sourceKind = 'official';
    data.sports.snapshots[0]!.snapshot.publishedAt = new Date(
      '2098-12-01T00:00:00Z',
    );
    for (const m of data.sports.matches)
      if (m.match.status === 'finished') m.resultKind = 'official';
    data.sports.adjustments.forEach((a) => (a.sourceKind = 'official'));
    const table = standingsForScope(data, data.stage!.id, null);
    expect(table.calculated!.basedOn).toBe('official');
    expect(table.newerResults).toBe(true);
    expect(table.comparison!.differences).toHaveLength(1);
    data.sports.snapshots[0]!.sourceKind = 'synthetic';
    expect(standingsForScope(data, data.stage!.id, null).comparison).toBeNull();
  });
});
