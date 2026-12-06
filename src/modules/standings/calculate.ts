import {
  competitionInputSchema,
  type CompetitionInput,
  type Scope,
} from '../competitions/contracts';
import { auditParsedCompetition, type Issue } from '../competitions/audit';

export type StandingRow = {
  participantId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  adjustment: number;
  rank: number;
  tied: boolean;
};
export type CalculatedStandings = {
  kind: 'calculated';
  basedOn: CompetitionInput['dataKind'];
  scope: Scope;
  throughRoundOrder: number | null;
  provisional: boolean;
  provisionalReasons: string[];
  issues: Issue[];
  rows: StandingRow[];
};

export class CompetitionIntegrityError extends Error {
  constructor(public readonly issues: Issue[]) {
    super(`Invalid competition input: ${issues.map((i) => i.code).join(', ')}`);
  }
}

export function calculateStandings(
  input: CompetitionInput,
): CalculatedStandings {
  const data = competitionInputSchema.parse(input);
  if (
    data.rules.points.win === null ||
    data.rules.points.draw === null ||
    data.rules.points.loss === null
  )
    throw new Error('Cannot calculate standings without scoring rules');
  const issues = auditParsedCompetition(data);
  if (issues.some((i) => i.severity === 'error'))
    throw new CompetitionIntegrityError(issues);
  const rows = new Map<string, StandingRow>(
    data.participants.map((p) => [
      p.id,
      {
        participantId: p.id,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0,
        adjustment: 0,
        rank: 0,
        tied: false,
      },
    ]),
  );
  const rounds = new Map(data.rounds.map((r) => [r.id, r.order]));
  const included = (order: number) =>
    data.throughRoundOrder === null || order <= data.throughRoundOrder;
  for (const m of data.matches) {
    if (m.status !== 'finished' || !included(rounds.get(m.roundId)!)) continue;
    // Both sides and scores have been validated by Zod and the integrity audit.
    const sides = [
      [m.homeParticipantId!, m.homeGoals!, m.awayGoals!],
      [m.awayParticipantId!, m.awayGoals!, m.homeGoals!],
    ] as const;
    for (const [participantId, gf, ga] of sides) {
      const row = rows.get(participantId)!;
      row.played += 1;
      row.goalsFor += gf;
      row.goalsAgainst += ga;
      if (gf > ga) {
        row.won += 1;
        row.points += data.rules.points.win;
      } else if (gf === ga) {
        row.drawn += 1;
        row.points += data.rules.points.draw;
      } else {
        row.lost += 1;
        row.points += data.rules.points.loss;
      }
    }
  }
  for (const a of data.adjustments) {
    if (!included(a.effectiveRoundOrder)) continue;
    const row = rows.get(a.participantId)!;
    row.adjustment += a.points;
    row.points += a.points;
  }
  const ordered = [...rows.values()];
  for (const row of ordered)
    row.goalDifference = row.goalsFor - row.goalsAgainst;
  const compare = (a: StandingRow, b: StandingRow) => {
    if (a.points !== b.points) return b.points - a.points;
    for (const criterion of data.rules.tieBreakers ?? []) {
      const key = criterion === 'wins' ? 'won' : criterion;
      const delta =
        criterion === 'goalsAgainst' ? a[key] - b[key] : b[key] - a[key];
      if (delta !== 0) return delta;
    }
    return 0;
  };
  // Stable input order is presentational only. Equal sporting keys share rank.
  ordered.sort(compare);
  ordered.forEach((row, i) => {
    const previous = ordered[i - 1];
    row.rank = previous && compare(previous, row) === 0 ? previous.rank : i + 1;
    row.tied = !!(
      (previous && compare(previous, row) === 0) ||
      (ordered[i + 1] && compare(row, ordered[i + 1]!) === 0)
    );
  });
  const provisionalReasons: string[] = [];
  if (data.rules.tieBreakers === null)
    provisionalReasons.push('unknown-tiebreakers');
  if (ordered.some((r) => r.tied)) provisionalReasons.push('unresolved-tie');
  if (data.throughRoundOrder === null)
    provisionalReasons.push('unknown-cutoff');
  if (
    data.matches.some(
      (m) =>
        (m.status === 'pending' || m.status === 'postponed') &&
        included(rounds.get(m.roundId)!),
    )
  )
    provisionalReasons.push('unfinished-matches-within-cutoff');
  for (const row of ordered) {
    if (
      Object.entries(row).some(
        ([key, value]) =>
          key !== 'participantId' &&
          typeof value === 'number' &&
          !Number.isSafeInteger(value),
      )
    )
      throw new RangeError('Standing totals exceed safe integer precision');
  }
  if (issues.length) provisionalReasons.push('scheduling-warnings');
  return {
    kind: 'calculated',
    basedOn: data.dataKind,
    scope: data.scope,
    throughRoundOrder: data.throughRoundOrder,
    provisional: provisionalReasons.length > 0,
    provisionalReasons,
    issues,
    rows: ordered,
  };
}
