import {
  competitionInputSchema,
  sameScope,
  type CompetitionInput,
} from './contracts';

export type Issue = {
  code: string;
  severity: 'error' | 'warning';
  entityId: string;
  detail: string;
};

/** No network, UI or persistence. Never repairs an input. */
export function auditCompetition(input: unknown): Issue[] {
  const parsed = competitionInputSchema.safeParse(input);
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ({
      code: 'invalid-input',
      severity: 'error',
      entityId: issue.path.join('.'),
      detail: issue.message,
    }));
  }
  return auditParsedCompetition(parsed.data);
}

export function auditParsedCompetition(data: CompetitionInput): Issue[] {
  const issues: Issue[] = [];
  const add = (
    code: string,
    entityId: string,
    detail: string,
    severity: Issue['severity'] = 'error',
  ) => issues.push({ code, severity, entityId, detail });
  for (const [label, rows] of Object.entries({
    participants: data.participants,
    rounds: data.rounds,
    matches: data.matches,
    byes: data.byes,
    adjustments: data.adjustments,
  })) {
    const seen = new Set<string>();
    for (const row of rows) {
      if (seen.has(row.id)) add('duplicate-id', row.id, label);
      seen.add(row.id);
    }
  }
  const participants = new Map(data.participants.map((p) => [p.id, p]));
  const rounds = new Map(data.rounds.map((r) => [r.id, r]));
  const teamIds = new Set<string>();
  for (const p of data.participants) {
    if (!sameScope(p, data.scope))
      add('scope-mismatch', p.id, 'Participant belongs to another scope');
    if (teamIds.has(p.teamId))
      add('duplicate-team', p.id, 'Team appears twice in this stage/group');
    teamIds.add(p.teamId);
  }
  const orders = new Set<number>();
  for (const r of data.rounds) {
    if (
      r.organizationId !== data.scope.organizationId ||
      r.competitionId !== data.scope.competitionId ||
      r.stageId !== data.scope.stageId
    )
      add('round-scope-mismatch', r.id, 'Round belongs to another stage');
    if (orders.has(r.order))
      add('duplicate-round-order', r.id, 'Ambiguous round order');
    orders.add(r.order);
  }
  const pairings = new Set<string>();
  const appearances = new Map<string, number>();
  for (const m of data.matches) {
    if (!sameScope(m, data.scope))
      add('scope-mismatch', m.id, 'Match belongs to another scope');
    if (!rounds.has(m.roundId)) add('unknown-round', m.id, m.roundId);
    for (const p of [m.homeParticipantId, m.awayParticipantId]) {
      if (p === null) continue;
      if (!participants.has(p)) add('unknown-participant', m.id, p);
      if (m.status !== 'cancelled') {
        const key = JSON.stringify([m.roundId, p]);
        appearances.set(key, (appearances.get(key) ?? 0) + 1);
      }
    }
    if (
      m.homeParticipantId !== null &&
      m.awayParticipantId !== null &&
      m.status !== 'cancelled'
    ) {
      const key = JSON.stringify([
        m.roundId,
        ...[m.homeParticipantId, m.awayParticipantId].sort(),
        m.tieId ?? null,
        m.leg ?? null,
      ]);
      if (pairings.has(key))
        add(
          'duplicate-match',
          m.id,
          'Same opponents in the same round; resolve before calculating',
        );
      pairings.add(key);
    }
  }
  for (const [key, count] of appearances) {
    if (count > 1)
      add(
        'multiple-matches-in-round',
        key,
        'May be legitimate; review scheduling',
        'warning',
      );
  }
  const byes = new Set<string>();
  for (const b of data.byes) {
    if (!sameScope(b, data.scope))
      add('scope-mismatch', b.id, 'Bye belongs to another scope');
    if (!rounds.has(b.roundId)) add('unknown-round', b.id, b.roundId);
    if (!participants.has(b.participantId))
      add('unknown-participant', b.id, b.participantId);
    const key = JSON.stringify([b.roundId, b.participantId]);
    if (byes.has(key)) add('duplicate-bye', b.id, 'Repeated explicit bye');
    byes.add(key);
    if (appearances.has(key))
      add(
        'bye-conflicts-with-match',
        b.id,
        'Participant also has a non-cancelled match',
      );
  }
  for (const a of data.adjustments) {
    if (!sameScope(a, data.scope))
      add('scope-mismatch', a.id, 'Adjustment belongs to another scope');
    if (!participants.has(a.participantId))
      add('unknown-participant', a.id, a.participantId);
  }
  return issues;
}
