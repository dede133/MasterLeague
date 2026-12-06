import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from './client';
import * as s from './schema';
import { alias } from 'drizzle-orm/pg-core';

const resultEvidence = alias(s.evidence, 'result_evidence');
const resultRun = alias(s.importRuns, 'result_run');
const resultSource = alias(s.sources, 'result_source');

/** Read model for B03 summaries. Every query is bounded by organization and scope. */
export async function getSportsSummary(
  db: Database,
  organizationId: string,
  stageIds: string[],
) {
  if (!stageIds.length)
    return {
      matches: [],
      participants: [],
      snapshots: [],
      rounds: [],
      byes: [],
      adjustments: [],
      scorers: [],
    };
  const [matches, participants, snapshots, rounds, byes, adjustments] =
    await Promise.all([
      db
        .select({
          match: s.matches,
          round: s.rounds.label,
          roundOrder: s.rounds.order,
          pitch: s.pitches.name,
          sourceKind: s.sources.dataKind,
          source: s.sources.uri,
          observedAt: s.importRuns.observedAt,
          locator: s.evidence.locator,
          resultSource: resultSource.uri,
          resultKind: resultSource.dataKind,
          resultObservedAt: resultRun.observedAt,
          resultLocator: resultEvidence.locator,
        })
        .from(s.matches)
        .innerJoin(
          s.rounds,
          and(
            eq(s.matches.roundId, s.rounds.id),
            eq(s.rounds.organizationId, organizationId),
          ),
        )
        .leftJoin(
          s.pitches,
          and(
            eq(s.matches.pitchId, s.pitches.id),
            eq(s.pitches.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.evidence,
          and(
            eq(s.matches.evidenceId, s.evidence.id),
            eq(s.evidence.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.importRuns,
          and(
            eq(s.evidence.importRunId, s.importRuns.id),
            eq(s.importRuns.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.sources,
          and(
            eq(s.importRuns.sourceId, s.sources.id),
            eq(s.sources.organizationId, organizationId),
          ),
        )
        .leftJoin(
          resultEvidence,
          and(
            eq(s.matches.resultEvidenceId, resultEvidence.id),
            eq(resultEvidence.organizationId, organizationId),
          ),
        )
        .leftJoin(
          resultRun,
          and(
            eq(resultEvidence.importRunId, resultRun.id),
            eq(resultRun.organizationId, organizationId),
          ),
        )
        .leftJoin(
          resultSource,
          and(
            eq(resultRun.sourceId, resultSource.id),
            eq(resultSource.organizationId, organizationId),
          ),
        )
        .where(
          and(
            eq(s.matches.organizationId, organizationId),
            inArray(s.matches.stageId, stageIds),
          ),
        )
        .orderBy(
          asc(s.matches.scheduledDate),
          asc(s.matches.scheduledTime),
          asc(s.rounds.order),
          asc(s.matches.id),
        ),
      db
        .select({
          id: s.stageEntries.id,
          name: s.teams.name,
          teamId: s.teams.id,
          organizationId: s.stageEntries.organizationId,
          competitionId: s.stageEntries.competitionId,
          stageId: s.stageEntries.stageId,
          groupId: s.stageEntries.groupId,
        })
        .from(s.stageEntries)
        .innerJoin(
          s.entries,
          and(
            eq(s.stageEntries.entryId, s.entries.id),
            eq(s.entries.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.teams,
          and(
            eq(s.entries.teamId, s.teams.id),
            eq(s.teams.organizationId, organizationId),
          ),
        )
        .where(
          and(
            eq(s.stageEntries.organizationId, organizationId),
            inArray(s.stageEntries.stageId, stageIds),
          ),
        ),
      db
        .select({
          snapshot: s.rankingSnapshots,
          sourceKind: s.sources.dataKind,
          source: s.sources.uri,
          observedAt: s.importRuns.observedAt,
          locator: s.evidence.locator,
        })
        .from(s.rankingSnapshots)
        .innerJoin(
          s.evidence,
          and(
            eq(s.rankingSnapshots.evidenceId, s.evidence.id),
            eq(s.evidence.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.importRuns,
          and(
            eq(s.evidence.importRunId, s.importRuns.id),
            eq(s.importRuns.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.sources,
          and(
            eq(s.importRuns.sourceId, s.sources.id),
            eq(s.sources.organizationId, organizationId),
          ),
        )
        .where(
          and(
            eq(s.rankingSnapshots.organizationId, organizationId),
            inArray(s.rankingSnapshots.stageId, stageIds),
          ),
        )
        .orderBy(
          sql`${s.rankingSnapshots.publishedAt} DESC NULLS LAST`,
          desc(s.importRuns.observedAt),
          asc(s.rankingSnapshots.id),
        ),
      db
        .select()
        .from(s.rounds)
        .where(
          and(
            eq(s.rounds.organizationId, organizationId),
            inArray(s.rounds.stageId, stageIds),
          ),
        )
        .orderBy(asc(s.rounds.order), asc(s.rounds.id)),
      db
        .select({
          bye: s.byes,
          source: s.sources.uri,
          observedAt: s.importRuns.observedAt,
          locator: s.evidence.locator,
        })
        .from(s.byes)
        .innerJoin(
          s.evidence,
          and(
            eq(s.byes.evidenceId, s.evidence.id),
            eq(s.evidence.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.importRuns,
          and(
            eq(s.evidence.importRunId, s.importRuns.id),
            eq(s.importRuns.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.sources,
          and(
            eq(s.importRuns.sourceId, s.sources.id),
            eq(s.sources.organizationId, organizationId),
          ),
        )
        .where(
          and(
            eq(s.byes.organizationId, organizationId),
            inArray(s.byes.stageId, stageIds),
          ),
        ),
      db
        .select({
          adjustment: s.pointAdjustments,
          sourceKind: s.sources.dataKind,
          source: s.sources.uri,
          locator: s.evidence.locator,
          observedAt: s.importRuns.observedAt,
        })
        .from(s.pointAdjustments)
        .innerJoin(
          s.evidence,
          and(
            eq(s.pointAdjustments.evidenceId, s.evidence.id),
            eq(s.evidence.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.importRuns,
          and(
            eq(s.evidence.importRunId, s.importRuns.id),
            eq(s.importRuns.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.sources,
          and(
            eq(s.importRuns.sourceId, s.sources.id),
            eq(s.sources.organizationId, organizationId),
          ),
        )
        .where(
          and(
            eq(s.pointAdjustments.organizationId, organizationId),
            inArray(s.pointAdjustments.stageId, stageIds),
          ),
        ),
    ]);
  const ids = snapshots
    .filter(({ snapshot }) => snapshot.kind === 'standings')
    .map(({ snapshot }) => snapshot.id);
  const scorerIds = snapshots
    .filter(({ snapshot }) => snapshot.kind === 'scorers')
    .map(({ snapshot }) => snapshot.id);
  const rows = ids.length
    ? await db
        .select()
        .from(s.standingRows)
        .where(
          and(
            eq(s.standingRows.organizationId, organizationId),
            inArray(s.standingRows.snapshotId, ids),
          ),
        )
        .orderBy(asc(s.standingRows.rank), asc(s.standingRows.id))
    : [];
  const scorerRows = scorerIds.length
    ? await db
        .select({
          row: s.scorerRows,
          sourceKind: s.sources.dataKind,
          source: s.sources.uri,
          observedAt: s.importRuns.observedAt,
          locator: s.evidence.locator,
        })
        .from(s.scorerRows)
        .innerJoin(
          s.evidence,
          and(
            eq(s.scorerRows.evidenceId, s.evidence.id),
            eq(s.evidence.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.importRuns,
          and(
            eq(s.evidence.importRunId, s.importRuns.id),
            eq(s.importRuns.organizationId, organizationId),
          ),
        )
        .innerJoin(
          s.sources,
          and(
            eq(s.importRuns.sourceId, s.sources.id),
            eq(s.sources.organizationId, organizationId),
          ),
        )
        .where(
          and(
            eq(s.scorerRows.organizationId, organizationId),
            inArray(s.scorerRows.snapshotId, scorerIds),
          ),
        )
        .orderBy(asc(s.scorerRows.id))
    : [];
  return {
    matches,
    participants,
    rounds,
    byes,
    adjustments,
    scorers: snapshots
      .filter(({ snapshot }) => snapshot.kind === 'scorers')
      .map((record) => ({
        ...record,
        rows: scorerRows.filter(
          ({ row }) => row.snapshotId === record.snapshot.id,
        ),
      })),
    snapshots: snapshots
      .filter(({ snapshot }) => snapshot.kind === 'standings')
      .map((record) => ({
        ...record,
        rows: rows.filter((row) => row.snapshotId === record.snapshot.id),
      })),
  };
}

export type SportsSummary = Awaited<ReturnType<typeof getSportsSummary>>;
