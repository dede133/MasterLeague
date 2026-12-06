import { describe, expect, it } from 'vitest';
import { createRepresentativeDemo } from './representative-synthetic';
import { calculateStandings } from '../modules/standings/calculate';

describe('representative synthetic competition', () => {
  it('is deterministic and uses the existing versioned contract', () => {
    expect(createRepresentativeDemo()).toEqual(createRepresentativeDemo());
    expect(createRepresentativeDemo().file.records).toHaveLength(552);
  });
  it('has a complete second division return schedule with one bye per round and no duplicate directed fixtures', () => {
    const second = createRepresentativeDemo().leagues[1]!;
    expect(second.participants).toHaveLength(11);
    expect(second.rounds).toHaveLength(22);
    expect(second.matches).toHaveLength(110);
    expect(second.byes).toHaveLength(22);
    const pairs = second.matches.map(
      (m) => `${m.homeParticipantId}/${m.awayParticipantId}`,
    );
    expect(new Set(pairs).size).toBe(110);
    for (const match of second.matches)
      expect(pairs).toContain(
        `${match.awayParticipantId}/${match.homeParticipantId}`,
      );
    for (const round of second.rounds) {
      const games = second.matches.filter((m) => m.roundId === round.id);
      const byes = second.byes.filter((b) => b.roundId === round.id);
      expect(games).toHaveLength(5);
      expect(byes).toHaveLength(1);
      expect(
        new Set([
          ...games.flatMap((m) => [m.homeParticipantId, m.awayParticipantId]),
          byes[0]!.participantId,
        ]).size,
      ).toBe(11);
    }
    for (const team of second.participants) {
      expect(
        second.matches.filter(
          (m) =>
            m.homeParticipantId === team.id || m.awayParticipantId === team.id,
        ),
      ).toHaveLength(20);
      expect(
        second.byes.filter((b) => b.participantId === team.id),
      ).toHaveLength(2);
    }
  });
  it('publishes the domain calculation and conserves score, point and scorer totals', () => {
    const { file, leagues } = createRepresentativeDemo();
    for (const league of leagues) {
      const calculated = calculateStandings(league);
      expect(calculated.issues.filter((i) => i.severity === 'error')).toEqual(
        [],
      );
      const finished = league.matches.filter((m) => m.status === 'finished');
      expect(calculated.rows.reduce((sum, r) => sum + r.played, 0)).toBe(
        finished.length * 2,
      );
      const goalTotal = finished.reduce(
        (sum, m) => sum + m.homeGoals! + m.awayGoals!,
        0,
      );
      expect(calculated.rows.reduce((sum, r) => sum + r.goalsFor, 0)).toBe(
        goalTotal,
      );
      expect(calculated.rows.reduce((sum, r) => sum + r.goalsAgainst, 0)).toBe(
        goalTotal,
      );
      const draws = finished.filter((m) => m.homeGoals === m.awayGoals).length;
      expect(calculated.rows.reduce((sum, r) => sum + r.points, 0)).toBe(
        3 * (finished.length - draws) + 2 * draws,
      );
      for (const row of calculated.rows) {
        expect(file.records).toContainEqual(
          expect.objectContaining({
            type: 'standing',
            data: expect.objectContaining({
              participant: { externalId: row.participantId },
              rank: row.rank,
              points: row.points,
              goalsFor: row.goalsFor,
              goalsAgainst: row.goalsAgainst,
              played: row.played,
            }),
          }),
        );
        const scorers = file.records.filter(
          (r) =>
            r.type === 'scorer' &&
            JSON.stringify(r.data.snapshot) ===
              JSON.stringify({
                externalId: `${league.scope.stageId}-goles-j9`,
              }) &&
            JSON.stringify(r.data.participant) ===
              JSON.stringify({ externalId: row.participantId }),
        );
        expect(
          scorers.reduce(
            (sum, r) => sum + (r.type === 'scorer' ? (r.data.goals ?? 0) : 0),
            0,
          ),
        ).toBe(row.goalsFor);
      }
    }
    expect(
      leagues[1]!.matches.filter((m) => m.status === 'finished'),
    ).toHaveLength(42);
    expect(
      leagues[1]!.matches.filter((m) => m.status === 'postponed'),
    ).toHaveLength(3);
  });
  it('retains the complete predecessor and adds a coherent partial third-division publication, homonyms and long names', () => {
    const { file } = createRepresentativeDemo();
    const scorers = file.records.filter((r) => r.type === 'scorer');
    const partial = scorers.filter(
      (r) =>
        JSON.stringify(r.data.snapshot) ===
        JSON.stringify({ externalId: 'tercera-seleccion-goles-j9' }),
    );
    expect(partial).toHaveLength(12);
    expect(
      new Set(partial.map((r) => JSON.stringify(r.data.participant))).size,
    ).toBe(6);
    const full = scorers.filter(
      (r) =>
        JSON.stringify(r.data.snapshot) ===
        JSON.stringify({ externalId: 'tercera-goles-j9' }),
    );
    expect(full).toHaveLength(24);
    for (const row of partial)
      expect(full).toContainEqual(
        expect.objectContaining({
          data: expect.objectContaining({
            sourcePlayerKey: row.data.sourcePlayerKey,
            goals: row.data.goals,
            rank: row.data.rank,
          }),
        }),
      );
    const second = scorers.filter(
      (r) =>
        JSON.stringify(r.data.snapshot) ===
        JSON.stringify({ externalId: 'segunda-goles-j9' }),
    );
    expect(
      second.filter((r) => r.data.displayName === 'Álex Cerezo'),
    ).toHaveLength(2);
    expect(
      second.some(
        (r) => r.data.displayName === 'Alejandro de la Fuente del Olivar',
      ),
    ).toBe(true);
    expect(second.filter((r) => r.data.rank === null)).toHaveLength(1);
  });
});
