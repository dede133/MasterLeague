import { and, eq, inArray } from 'drizzle-orm';
import type { Database } from './client';
import * as s from './schema';

/** Public records are read within one organization and filtered by their explicit scope. */
export async function getPublications(
  db: Database,
  organizationId: string,
  seasonId?: string,
  competitionId?: string,
) {
  const [
    documents,
    bulletins,
    sanctions,
    recognitions,
    information,
    ties,
    teams,
    facilities,
    competitions,
  ] = await Promise.all([
    db
      .select()
      .from(s.documents)
      .where(eq(s.documents.organizationId, organizationId)),
    db
      .select()
      .from(s.bulletins)
      .where(eq(s.bulletins.organizationId, organizationId)),
    db
      .select()
      .from(s.sanctions)
      .where(eq(s.sanctions.organizationId, organizationId)),
    db
      .select()
      .from(s.recognitions)
      .where(eq(s.recognitions.organizationId, organizationId)),
    db
      .select()
      .from(s.organizationInfo)
      .where(eq(s.organizationInfo.organizationId, organizationId)),
    db.select().from(s.ties).where(eq(s.ties.organizationId, organizationId)),
    db.select().from(s.teams).where(eq(s.teams.organizationId, organizationId)),
    db
      .select()
      .from(s.facilities)
      .where(eq(s.facilities.organizationId, organizationId)),
    db
      .select()
      .from(s.competitions)
      .where(eq(s.competitions.organizationId, organizationId)),
  ]);
  const provenance = await db
    .select({
      id: s.evidence.id,
      locator: s.evidence.locator,
      source: s.sources.uri,
      observedAt: s.importRuns.observedAt,
      kind: s.sources.dataKind,
    })
    .from(s.evidence)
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
        eq(s.evidence.organizationId, organizationId),
        inArray(
          s.evidence.id,
          [
            ...documents,
            ...bulletins,
            ...sanctions,
            ...recognitions,
            ...information,
            ...ties,
          ].map((r) => r.evidenceId),
        ),
      ),
    );
  const evidence = new Map(provenance.map((p) => [p.id, p]));
  const decorate = <T extends { evidenceId: string }>(rows: T[]) =>
    rows.map((row) => ({ ...row, provenance: evidence.get(row.evidenceId) }));
  const scope = <
    T extends { seasonId: string | null; competitionId: string | null },
  >(
    rows: T[],
  ) =>
    rows.filter(
      (r) =>
        (!r.seasonId || r.seasonId === seasonId) &&
        (!r.competitionId ||
          competitions.some(
            (c) => c.id === r.competitionId && c.seasonId === seasonId,
          )) &&
        (!competitionId ||
          !r.competitionId ||
          r.competitionId === competitionId),
    );
  return {
    documents: decorate(scope(documents)),
    bulletins: decorate(scope(bulletins)),
    sanctions: decorate(scope(sanctions)),
    recognitions: decorate(scope(recognitions)),
    information: decorate(information)[0] ?? null,
    ties: decorate(ties),
    teams,
    facilities,
  };
}
