import { describe, expect, it } from 'vitest';
import {
  competitionInputSchema,
  rulesSchema,
  type CompetitionInput,
} from '../competitions/contracts';
import { auditCompetition } from '../competitions/audit';
import { calculateStandings, CompetitionIntegrityError } from './calculate';
import { compareStandings, type PublishedStandings } from './compare';
import {
  createFixtures,
  fixtureCompetition,
  fixtureId,
  fixturePublishedStandings,
} from '../../db/fixtures';

function input(): CompetitionInput {
  const scope = {
    organizationId: 'org',
    competitionId: 'competition',
    stageId: 'stage',
    groupId: null,
  };
  return {
    scope,
    dataKind: 'synthetic',
    throughRoundOrder: 1,
    rules: {
      points: { win: 3, draw: 1, loss: 0 },
      tieBreakers: ['goalDifference', 'goalsFor'],
    },
    participants: [
      { ...scope, id: 'a', teamId: 'team-a' },
      { ...scope, id: 'b', teamId: 'team-b' },
    ],
    rounds: [
      {
        organizationId: 'org',
        competitionId: 'competition',
        stageId: 'stage',
        id: 'r1',
        order: 1,
      },
    ],
    matches: [
      {
        ...scope,
        id: 'm1',
        roundId: 'r1',
        homeParticipantId: 'a',
        awayParticipantId: 'b',
        status: 'finished',
        homeGoals: 2,
        awayGoals: 1,
      },
    ],
    byes: [],
    adjustments: [],
  };
}
function published(data: CompetitionInput): PublishedStandings {
  return {
    kind: 'published',
    dataKind: data.dataKind,
    scope: data.scope,
    throughRoundOrder: data.throughRoundOrder,
    rows: calculateStandings(data).rows.map(
      ({
        participantId,
        rank,
        played,
        won,
        drawn,
        lost,
        goalsFor,
        goalsAgainst,
        goalDifference,
        points,
      }) => ({
        participantId,
        rank,
        played,
        won,
        drawn,
        lost,
        goalsFor,
        goalsAgainst,
        goalDifference,
        points,
      }),
    ),
  };
}

describe('deterministic standings', () => {
  it('accepts entirely unknown scoring rules but never calculates a table from them', () => {
    const data = input();
    data.rules.points = { win: null, draw: null, loss: null };
    expect(competitionInputSchema.safeParse(data).success).toBe(true);
    expect(() => calculateStandings(data)).toThrow(
      'Cannot calculate standings without scoring rules',
    );
    expect(
      competitionInputSchema.safeParse({
        ...data,
        rules: { ...data.rules, points: { win: 3, draw: null, loss: 0 } },
      }).success,
    ).toBe(false);
  });
  it('calculates both sides, points and goal difference without mutating input', () => {
    const data = input();
    const before = structuredClone(data);
    const result = calculateStandings(data);
    expect(result.kind).toBe('calculated');
    expect(result.basedOn).toBe('synthetic');
    expect(result.rows[0]).toMatchObject({
      participantId: 'a',
      played: 1,
      won: 1,
      drawn: 0,
      lost: 0,
      goalsFor: 2,
      goalsAgainst: 1,
      goalDifference: 1,
      points: 3,
      rank: 1,
    });
    expect(result.rows[1]).toMatchObject({
      participantId: 'b',
      played: 1,
      won: 0,
      drawn: 0,
      lost: 1,
      goalsFor: 1,
      goalsAgainst: 2,
      goalDifference: -1,
      points: 0,
    });
    expect(data).toEqual(before);
    expect(calculateStandings(data)).toEqual(result);
  });
  it('uses configurable win/draw/loss points including negative loss points', () => {
    const data = input();
    data.rules.points = { win: 5, draw: 2, loss: -1 };
    expect(calculateStandings(data).rows.map((r) => r.points)).toEqual([5, -1]);
    data.matches[0]!.homeGoals = 1;
    expect(calculateStandings(data).rows.map((r) => r.points)).toEqual([2, 2]);
  });
  it('counts a confirmed 0-0 as a draw', () => {
    const data = input();
    data.matches[0]!.homeGoals = 0;
    data.matches[0]!.awayGoals = 0;
    for (const row of calculateStandings(data).rows)
      expect(row).toMatchObject({
        played: 1,
        drawn: 1,
        points: 1,
        goalsFor: 0,
        goalsAgainst: 0,
      });
  });
  it.each(['pending', 'postponed', 'cancelled'] as const)(
    'excludes %s matches',
    (status) => {
      const data = input();
      Object.assign(data.matches[0]!, {
        status,
        homeGoals: null,
        awayGoals: null,
      });
      expect(
        calculateStandings(data).rows.every(
          (r) => r.played === 0 && r.points === 0,
        ),
      ).toBe(true);
    },
  );
  it('supports unknown participants in a future knockout fixture', () => {
    const data = input();
    Object.assign(data.matches[0]!, {
      status: 'pending',
      homeParticipantId: null,
      awayParticipantId: null,
      homeGoals: null,
      awayGoals: null,
    });
    expect(auditCompetition(data)).toEqual([]);
    expect(calculateStandings(data).rows.every((r) => r.played === 0)).toBe(
      true,
    );
  });
  it('rejects unknown results disguised as zero and finished matches without both goals', () => {
    const data = input();
    data.matches[0]!.status = 'pending';
    expect(competitionInputSchema.safeParse(data).success).toBe(false);
    data.matches[0]!.status = 'finished';
    data.matches[0]!.awayGoals = null;
    expect(competitionInputSchema.safeParse(data).success).toBe(false);
  });
  it('rejects negative and fractional goals', () => {
    const data = input();
    for (const value of [-1, 0.5]) {
      data.matches[0]!.homeGoals = value;
      expect(competitionInputSchema.safeParse(data).success).toBe(false);
    }
  });
  it('never counts an explicit bye as a played match', () => {
    const data = input();
    data.matches = [];
    data.byes = [
      { ...data.scope, id: 'bye', roundId: 'r1', participantId: 'a' },
    ];
    expect(auditCompetition(data)).toEqual([]);
    expect(calculateStandings(data).rows[0]).toMatchObject({
      played: 0,
      points: 0,
    });
  });
  it('applies positive and negative adjustments only at their effective cutoff', () => {
    const data = input();
    data.adjustments = [
      {
        ...data.scope,
        id: 'penalty',
        participantId: 'a',
        points: -2,
        reason: 'Synthetic resolution',
        evidenceId: 'e1',
        effectiveRoundOrder: 1,
      },
      {
        ...data.scope,
        id: 'bonus',
        participantId: 'b',
        points: 4,
        reason: 'Synthetic correction',
        evidenceId: 'e2',
        effectiveRoundOrder: 2,
      },
    ];
    expect(
      calculateStandings(data).rows.find((r) => r.participantId === 'a'),
    ).toMatchObject({ points: 1, adjustment: -2 });
    expect(
      calculateStandings(data).rows.find((r) => r.participantId === 'b')!
        .points,
    ).toBe(0);
    data.throughRoundOrder = 2;
    expect(calculateStandings(data).rows[0]).toMatchObject({
      participantId: 'b',
      points: 4,
      adjustment: 4,
    });
  });
  it('excludes results after the selected round cutoff', () => {
    const data = input();
    data.rounds.push({ ...data.rounds[0]!, id: 'r2', order: 2 });
    data.matches[0]!.roundId = 'r2';
    expect(calculateStandings(data).rows.every((r) => r.played === 0)).toBe(
      true,
    );
  });
  it('keeps unresolved equal keys tied, sharing ranks instead of inventing alphabetical order', () => {
    const data = input();
    data.matches = [];
    data.participants.reverse();
    const result = calculateStandings(data);
    expect(result.rows.map((r) => [r.participantId, r.rank, r.tied])).toEqual([
      ['b', 1, true],
      ['a', 1, true],
    ]);
    expect(result.provisionalReasons).toContain('unresolved-tie');
  });
  it('does not apply hidden tie breakers when official rules are unknown', () => {
    const data = input();
    data.rules.points = { win: 1, draw: 1, loss: 1 };
    data.rules.tieBreakers = null;
    const result = calculateStandings(data);
    expect(result.rows.map((r) => r.rank)).toEqual([1, 1]);
    expect(result.provisionalReasons).toContain('unknown-tiebreakers');
  });
  it.each(['goalDifference', 'goalsFor', 'wins', 'goalsAgainst'] as const)(
    'orders by supported criterion %s',
    (criterion) => {
      const data = input();
      data.rules.points = { win: 0, draw: 0, loss: 0 };
      data.rules.tieBreakers = [criterion];
      data.participants.reverse();
      expect(calculateStandings(data).rows[0]!.participantId).toBe('a');
    },
  );
  it('honors criterion order and rejects unsupported or repeated criteria', () => {
    const data = input();
    data.rules.points = { win: 0, draw: 0, loss: 0 };
    data.rules.tieBreakers = ['wins', 'goalsFor'];
    data.participants.push(
      { ...data.scope, id: 'c', teamId: 'team-c' },
      { ...data.scope, id: 'd', teamId: 'team-d' },
    );
    Object.assign(data.matches[0]!, {
      awayParticipantId: 'c',
      homeGoals: 3,
      awayGoals: 4,
    });
    data.matches.push({
      ...data.matches[0]!,
      id: 'm2',
      homeParticipantId: 'b',
      awayParticipantId: 'd',
      homeGoals: 1,
      awayGoals: 0,
    });
    const winsFirst = calculateStandings(data).rows.map((r) => r.participantId);
    expect(winsFirst.indexOf('b')).toBeLessThan(winsFirst.indexOf('a'));
    data.rules.tieBreakers = ['goalsFor', 'wins'];
    const goalsFirst = calculateStandings(data).rows.map(
      (r) => r.participantId,
    );
    expect(goalsFirst.indexOf('a')).toBeLessThan(goalsFirst.indexOf('b'));
    expect(
      rulesSchema.safeParse({ ...data.rules, tieBreakers: ['headToHead'] })
        .success,
    ).toBe(false);
    expect(
      rulesSchema.safeParse({ ...data.rules, tieBreakers: ['wins', 'wins'] })
        .success,
    ).toBe(false);
  });
  it('labels unknown coverage as provisional', () => {
    const data = input();
    data.throughRoundOrder = null;
    expect(calculateStandings(data).provisionalReasons).toContain(
      'unknown-cutoff',
    );
  });
});

describe('integrity audit', () => {
  it('rejects duplicate IDs and opponent pairings, including swapped sides', () => {
    const data = input();
    data.matches.push({ ...data.matches[0]! });
    expect(auditCompetition(data).map((i) => i.code)).toContain('duplicate-id');
    expect(() => calculateStandings(data)).toThrow(CompetitionIntegrityError);
    data.matches[1]!.id = 'm2';
    data.matches[1]!.homeParticipantId = 'b';
    data.matches[1]!.awayParticipantId = 'a';
    expect(auditCompetition(data).map((i) => i.code)).toContain(
      'duplicate-match',
    );
  });
  it('allows the same opponents on different rounds', () => {
    const data = input();
    data.rounds.push({ ...data.rounds[0]!, id: 'r2', order: 2 });
    data.matches.push({ ...data.matches[0]!, id: 'm2', roundId: 'r2' });
    expect(auditCompetition(data)).toEqual([]);
  });
  it('detects unknown teams, rounds and duplicate team participation', () => {
    const data = input();
    data.participants[1]!.teamId = data.participants[0]!.teamId;
    data.matches[0]!.homeParticipantId = 'missing';
    data.matches[0]!.roundId = 'missing-round';
    expect(auditCompetition(data).map((i) => i.code)).toEqual(
      expect.arrayContaining([
        'unknown-participant',
        'unknown-round',
        'duplicate-team',
      ]),
    );
  });
  it('detects cross-organization and cross-group inputs', () => {
    const data = input();
    data.participants[0]!.organizationId = 'other';
    data.matches[0]!.groupId = 'other-group';
    expect(
      auditCompetition(data).filter((i) => i.code === 'scope-mismatch'),
    ).toHaveLength(2);
  });
  it('detects bye conflicts and repeated explicit byes', () => {
    const data = input();
    const bye = { ...data.scope, id: 'bye', roundId: 'r1', participantId: 'a' };
    data.byes = [bye, { ...bye, id: 'bye2' }];
    expect(auditCompetition(data).map((i) => i.code)).toEqual(
      expect.arrayContaining(['bye-conflicts-with-match', 'duplicate-bye']),
    );
  });
  it('reports malformed records without inventing repairs', () => {
    expect(
      auditCompetition({ matches: [] }).every(
        (i) => i.code === 'invalid-input',
      ),
    ).toBe(true);
    const data = input();
    data.matches[0]!.awayParticipantId = 'a';
    expect(auditCompetition(data).some((i) => i.code === 'invalid-input')).toBe(
      true,
    );
  });
});

describe('published versus calculated', () => {
  it('compares matching cuts and retains both differing values', () => {
    const data = input();
    const official = published(data);
    official.rows[0]!.goalsFor = 7;
    const before = structuredClone(official);
    const result = compareStandings(calculateStandings(data), official);
    expect(result.conclusive).toBe(true);
    expect(result.differences).toEqual([
      { participantId: 'a', field: 'goalsFor', published: 7, calculated: 2 },
    ]);
    expect(official).toEqual(before);
  });
  it('reports missing rows and keeps unknown figures unknown', () => {
    const data = input();
    const official = published(data);
    official.rows.pop();
    official.rows[0]!.goalsFor = null;
    const result = compareStandings(calculateStandings(data), official);
    expect(result.differences).toContainEqual({
      participantId: 'b',
      field: 'presence',
      published: null,
      calculated: 1,
    });
    expect(result.unknownFields).toContainEqual({
      participantId: 'a',
      field: 'goalsFor',
    });
    expect(result.conclusive).toBe(false);
  });
  it('does not call mismatched or unknown cuts conclusive', () => {
    const data = input();
    const official = published(data);
    for (const cutoff of [null, 2]) {
      official.throughRoundOrder = cutoff;
      expect(
        compareStandings(calculateStandings(data), official).sameCutoff,
      ).toBe(false);
    }
  });
  it('refuses different scopes, synthetic/official mixtures and repeated published rows', () => {
    const data = input();
    const calculated = calculateStandings(data);
    const official = published(data);
    official.scope = { ...official.scope, organizationId: 'other' };
    expect(() => compareStandings(calculated, official)).toThrow(
      'different scopes',
    );
    official.scope = data.scope;
    official.dataKind = 'official';
    expect(() => compareStandings(calculated, official)).toThrow(
      'synthetic and official',
    );
    official.dataKind = 'synthetic';
    official.rows.push({ ...official.rows[0]! });
    expect(() => compareStandings(calculated, official)).toThrow('Duplicate');
  });
});

describe('same domain, structurally different organizations', () => {
  const fixtures = createFixtures();
  it('audits all fixture scopes with the same function', () => {
    for (const stage of fixtures.stages) {
      const groups = fixtures.groups.filter((g) => g.stageId === stage.id);
      for (const group of groups.length ? groups.map((g) => g.id) : [null])
        expect(
          auditCompetition(fixtureCompetition(fixtures, stage.id, group)),
        ).toEqual([]);
    }
  });
  it('uses 3/1/0, 2/1/0 and 4/2/0 from data, not organization names', () => {
    const a = calculateStandings(
      fixtureCompetition(fixtures, fixtureId('a-stage-1'), null, 2),
    );
    const b = calculateStandings(
      fixtureCompetition(
        fixtures,
        fixtureId('b-groups'),
        fixtureId('b-group-1'),
        1,
      ),
    );
    const nextSeason = calculateStandings(
      fixtureCompetition(fixtures, fixtureId('b-league'), null, 1),
    );
    expect(a.rows.map((r) => r.points)).toEqual([3, 1, 0]);
    expect(b.rows.map((r) => r.points)).toEqual([2, 0]);
    expect(nextSeason.rows[0]!.points).toBe(4);
  });
  it('retains the deliberate synthetic published discrepancy', () => {
    const calculated = calculateStandings(
      fixtureCompetition(fixtures, fixtureId('a-stage-1'), null, 2),
    );
    const result = compareStandings(
      calculated,
      fixturePublishedStandings(fixtures, fixtureId('a-standings')),
    );
    expect(result.differences).toContainEqual(
      expect.objectContaining({
        field: 'goalsFor',
        published: 1,
        calculated: 0,
      }),
    );
    expect(result.conclusive).toBe(false);
  });
});
