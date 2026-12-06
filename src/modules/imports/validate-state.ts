import { competitionInputSchema } from '../competitions/contracts';
import { auditCompetition } from '../competitions/audit';
import { calculateStandings } from '../standings/calculate';
import {
  compareStandings,
  publishedStandingsSchema,
} from '../standings/compare';
import { registry } from './registry';
import { entityTypes, type EntityType } from './contract';
import type { Plan } from './plan';
import type { Row } from './types';
import { rowCompetition } from './state';

/** Validate the merged state, not just the incoming fragment. No writes or repairs. */
export function validateState(plan: Plan, touched: Set<string>) {
  const { state, report } = plan;
  const error = (code: string, message: string, record?: string) =>
    report.errors.push({ code, message, record });
  const warning = (code: string, message: string, record?: string) =>
    report.warnings.push({ code, message, record });
  for (const item of plan.records) {
    const row = item.row;
    for (const link of Object.values(registry[item.type].links)) {
      const id = row[link.column];
      if (id === null || id === undefined) continue;
      const parent = state.rows[link.type].get(String(id));
      if (!parent || parent.organizationId !== row.organizationId) {
        error(
          'unknown-reference',
          'Reference missing from merged organization',
          item.record.locator,
        );
        continue;
      }
      if (row.stageId && parent.stageId && row.stageId !== parent.stageId)
        error(
          'stage-mismatch',
          'References must belong to the same phase',
          item.record.locator,
        );
      if (
        registry[link.type].scoped &&
        rowCompetition(link.type, parent, state.rows) !==
          (row.competitionId ?? rowCompetition(item.type, row, state.rows))
      )
        error(
          'competition-mismatch',
          'Reference belongs to another competition',
          item.record.locator,
        );
    }
    if (
      item.type === 'season' &&
      typeof row.startsOn === 'string' &&
      typeof row.endsOn === 'string' &&
      row.startsOn > row.endsOn
    )
      error(
        'season-date-order',
        'Season ends before it starts',
        item.record.locator,
      );
    if (item.type === 'standing' || item.type === 'scorer') {
      const snapshot = state.rows.ranking.get(String(row.snapshotId));
      const participant = state.rows.participant.get(String(row.participantId));
      if (
        snapshot?.kind !== (item.type === 'standing' ? 'standings' : 'scorers')
      )
        error(
          'ranking-kind-mismatch',
          'Row does not match the ranking type',
          item.record.locator,
        );
      if (
        participant &&
        (participant.groupId ?? null) !== (snapshot?.groupId ?? null)
      )
        error(
          'group-mismatch',
          'Ranking row belongs to another group',
          item.record.locator,
        );
    }
  }
  // Check all merged records: correcting one leg must also revalidate its published tie.
  for (const tie of state.rows.tie.values()) {
    const stage = state.rows.stage.get(String(tie.stageId));
    const matches = [...state.rows.match.values()].filter(
      (m) => m.tieId === tie.id,
    );
    if (stage?.kind !== 'knockout')
      error('tie-format', 'Ties require a knockout phase', tie.id);
    if (
      matches.length > Number(tie.expectedMatches) ||
      matches.some((m) => Number(m.leg) > Number(tie.expectedMatches))
    )
      error('tie-legs', 'Tie has more legs than configured', tie.id);
    if (new Set(matches.map((m) => m.leg)).size !== matches.length)
      error('tie-leg-duplicate', 'Repeated tie leg', tie.id);
    const sides = new Set(
      matches
        .flatMap((m) => [m.homeParticipantId, m.awayParticipantId])
        .filter(Boolean),
    );
    if (sides.size > 2)
      error('tie-opponents', 'Tie contains more than two participants', tie.id);
    if (tie.winnerParticipantId && !sides.has(tie.winnerParticipantId))
      error(
        'tie-winner',
        'Published qualifier must be a participant in this tie',
        tie.id,
      );
  }
  for (const match of state.rows.match.values()) {
    const hasPenalties =
      match.homePenalties != null || match.awayPenalties != null;
    if (
      hasPenalties &&
      (match.status !== 'finished' ||
        typeof match.homePenalties !== 'number' ||
        typeof match.awayPenalties !== 'number' ||
        match.homePenalties === match.awayPenalties ||
        state.rows.stage.get(String(match.stageId))?.kind !== 'knockout')
    )
      error(
        'invalid-penalties',
        'Penalties require a completed knockout match and two distinct counts',
        match.id,
      );
    if ((match.tieId == null) !== (match.leg == null))
      error('invalid-leg', 'Tie and leg must be provided together', match.id);
    if (match.tieId) {
      const tie = state.rows.tie.get(String(match.tieId));
      if (
        !tie ||
        tie.stageId !== match.stageId ||
        tie.roundId !== match.roundId
      )
        error(
          'tie-scope',
          'Leg must belong to the same phase and round as its tie',
          match.id,
        );
    }
  }
  for (const type of [
    'document',
    'bulletin',
    'sanction',
    'recognition',
  ] as const) {
    for (const row of state.rows[type].values()) {
      const competition = state.rows.competition.get(String(row.competitionId));
      if (row.seasonId && competition && row.seasonId !== competition.seasonId)
        error(
          'publication-season',
          'Publication season differs from competition season',
          row.id,
        );
      if (row.documentId) {
        const document = state.rows.document.get(String(row.documentId));
        if (
          (document?.competitionId &&
            document.competitionId !== row.competitionId) ||
          (document?.seasonId &&
            document.seasonId !== (row.seasonId ?? competition?.seasonId))
        )
          error(
            'document-scope',
            'Associated document is outside publication scope',
            row.id,
          );
      }
      if (type === 'sanction' && row.roundId) {
        const round = state.rows.round.get(String(row.roundId));
        const stage = state.rows.stage.get(String(round?.stageId));
        if (!row.competitionId || stage?.competitionId !== row.competitionId)
          error(
            'sanction-round',
            'Disciplinary round requires its competition',
            row.id,
          );
      }
    }
  }
  const uniqueness: Partial<Record<EntityType, string[]>> = {
    season: ['slug'],
    competition: ['seasonId', 'slug'],
    division: ['competitionId', 'slug'],
    group: ['stageId', 'name'],
    team: ['slug'],
    pitch: ['facilityId', 'name'],
    entry: ['competitionId', 'teamId'],
    participant: ['stageId', 'entryId'],
    round: ['stageId', 'order'],
    bye: ['roundId', 'participantId'],
    standing: ['snapshotId', 'participantId'],
    organizationInfo: ['organizationId'],
  };
  for (const type of entityTypes) {
    const fields = uniqueness[type];
    if (!fields) continue;
    const seen = new Set<string>();
    for (const row of state.rows[type].values()) {
      const key = JSON.stringify(fields.map((field) => row[field]));
      if (seen.has(key))
        error(
          'duplicate-natural-key',
          `${type} repeats ${fields.join('/')}; bind an existing identity explicitly`,
          row.id,
        );
      seen.add(key);
    }
  }
  const participantTeam = (p: Row) =>
    state.rows.entry.get(String(p.entryId))?.teamId;
  const inGroup = (row: Row, stageId: string, groupId: unknown) =>
    row.stageId === stageId && (row.groupId ?? null) === (groupId ?? null);
  for (const stage of state.rows.stage.values()) {
    if (!touched.has(String(stage.competitionId))) continue;
    const competition = state.rows.competition.get(String(stage.competitionId));
    if (!competition) {
      error('missing-competition', 'Phase has no competition', stage.id);
      continue;
    }
    const groupIds = new Set<unknown>([
      null,
      ...[...state.rows.group.values()]
        .filter((g) => g.stageId === stage.id)
        .map((g) => g.id),
    ]);
    for (const groupId of groupIds) {
      const scope = {
        organizationId: stage.organizationId,
        competitionId: competition.id,
        stageId: stage.id,
        groupId,
      };
      const participants = [...state.rows.participant.values()].filter((p) =>
        inGroup(p, stage.id, groupId),
      );
      const input = {
        scope,
        dataKind: plan.organization.dataKind,
        throughRoundOrder: null,
        rules: {
          points: {
            win: competition.winPoints,
            draw: competition.drawPoints,
            loss: competition.lossPoints,
          },
          tieBreakers: competition.tieBreakers ?? null,
        },
        participants: participants.map((p) => ({
          ...scope,
          id: p.id,
          teamId: participantTeam(p),
        })),
        rounds: [...state.rows.round.values()]
          .filter((r) => r.stageId === stage.id)
          .map((r) => ({
            organizationId: r.organizationId,
            competitionId: competition.id,
            stageId: stage.id,
            id: r.id,
            order: r.order,
          })),
        matches: [...state.rows.match.values()]
          .filter((m) => inGroup(m, stage.id, groupId))
          .map((m) => ({
            ...scope,
            id: m.id,
            roundId: m.roundId,
            tieId: m.tieId ?? null,
            leg: m.leg ?? null,
            homeParticipantId: m.homeParticipantId,
            awayParticipantId: m.awayParticipantId,
            status: m.status,
            homeGoals: m.homeGoals,
            awayGoals: m.awayGoals,
          })),
        byes: [...state.rows.bye.values()]
          .filter((b) => inGroup(b, stage.id, groupId))
          .map((b) => ({
            ...scope,
            id: b.id,
            roundId: b.roundId,
            participantId: b.participantId,
          })),
        adjustments: [...state.rows.adjustment.values()]
          .filter((a) => participants.some((p) => p.id === a.participantId))
          .map((a) => ({
            ...scope,
            id: a.id,
            participantId: a.participantId,
            points: a.points,
            reason: a.reason,
            evidenceId: a.evidenceId,
            effectiveRoundOrder: a.effectiveRoundOrder,
          })),
      };
      const issues = auditCompetition(input);
      for (const issue of issues)
        (issue.severity === 'error' ? error : warning)(
          issue.code,
          issue.detail,
          issue.entityId,
        );
      const parsed = competitionInputSchema.safeParse(input);
      if (!parsed.success || issues.some((i) => i.severity === 'error'))
        continue;
      for (const snapshot of state.rows.ranking.values()) {
        if (
          snapshot.kind !== 'standings' ||
          !inGroup(snapshot, stage.id, groupId)
        )
          continue;
        const publishedRows = [...state.rows.standing.values()].filter(
          (r) => r.snapshotId === snapshot.id,
        );
        const published = publishedStandingsSchema.safeParse({
          kind: 'published',
          dataKind: plan.organization.dataKind,
          scope,
          throughRoundOrder: snapshot.throughRoundOrder,
          rows: publishedRows.map((r) => ({
            participantId: r.participantId,
            rank: r.rank,
            played: r.played,
            won: r.won,
            drawn: r.drawn,
            lost: r.lost,
            goalsFor: r.goalsFor,
            goalsAgainst: r.goalsAgainst,
            goalDifference: r.goalDifference,
            points: r.points,
          })),
        });
        if (!published.success) {
          error(
            'invalid-published-ranking',
            'Published rows do not satisfy the structural contract',
            snapshot.id,
          );
          continue;
        }
        const calculated = calculateStandings({
          ...parsed.data,
          throughRoundOrder: published.data.throughRoundOrder,
        });
        const comparison = compareStandings(calculated, published.data);
        const cutoffExists =
          published.data.throughRoundOrder !== null &&
          parsed.data.rounds.some(
            (r) => r.order === published.data.throughRoundOrder,
          );
        report.discrepancies.push({
          snapshotId: snapshot.id,
          sameCutoff: comparison.sameCutoff,
          conclusive: comparison.conclusive && cutoffExists,
          differences: comparison.differences,
          provisionalReasons: calculated.provisionalReasons,
          unknownFields: comparison.unknownFields,
        });
        if (comparison.differences.length)
          warning(
            'published-differs',
            'Published standings differ from the calculation; both values are retained',
            snapshot.id,
          );
        if (!cutoffExists)
          warning(
            'cutoff-unverified',
            'The published cutoff is unknown or not present; comparison is provisional',
            snapshot.id,
          );
        for (const row of publishedRows)
          if (
            [row.played, row.won, row.drawn, row.lost].every(
              (v) => typeof v === 'number',
            ) &&
            row.played !==
              (row.won as number) + (row.drawn as number) + (row.lost as number)
          )
            warning(
              'published-arithmetic',
              'Published PJ differs from V+E+D; source is retained',
              row.id,
            );
      }
    }
  }
}
