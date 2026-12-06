import { and, asc, eq, inArray } from 'drizzle-orm';
import { desc, isNotNull } from 'drizzle-orm';
import { getDatabase, type Database } from './client';
import { listOrganizations } from './catalog';
import { getPublications } from './publications';
import { getSportsSummary } from './sports';
import * as s from './schema';

export const organizationPath = (slug: string) =>
  `/o/${encodeURIComponent(slug)}`;

/** Resolve once per request; navigation metadata is seasonal, sports reads use only the selected scope. */
export async function loadPortal(
  organizationSlug: string,
  context: string[],
  db: Database = getDatabase(),
) {
  if (context.length > 4 || organizationSlug.length > 200) return null;
  const [organizations, organizationRows] = await Promise.all([
    listOrganizations(db),
    db
      .select()
      .from(s.organizations)
      .where(eq(s.organizations.slug, organizationSlug))
      .limit(1),
  ]);
  const organization = organizationRows[0];
  if (!organization) return null;
  const seasons = await db
    .select()
    .from(s.seasons)
    .where(eq(s.seasons.organizationId, organization.id))
    .orderBy(asc(s.seasons.label));
  const season = context[0]
    ? seasons.find((s) => s.slug === context[0])
    : seasons[0];
  if (context[0] && !season) return null;
  const competitions = season
    ? await db
        .select()
        .from(s.competitions)
        .where(
          and(
            eq(s.competitions.organizationId, organization.id),
            eq(s.competitions.seasonId, season.id),
          ),
        )
        .orderBy(asc(s.competitions.name))
    : [];
  const competition = context[1]
    ? competitions.find((c) => c.slug === context[1])
    : null;
  if (context[1] && !competition) return null;
  const competitionIds = competitions.map((c) => c.id);
  const [stages, divisions] = competitionIds.length
    ? await Promise.all([
        db
          .select()
          .from(s.stages)
          .where(
            and(
              eq(s.stages.organizationId, organization.id),
              inArray(s.stages.competitionId, competitionIds),
            ),
          )
          .orderBy(asc(s.stages.order), asc(s.stages.name)),
        db
          .select()
          .from(s.divisions)
          .where(
            and(
              eq(s.divisions.organizationId, organization.id),
              inArray(s.divisions.competitionId, competitionIds),
            ),
          )
          .orderBy(asc(s.divisions.order), asc(s.divisions.name)),
      ])
    : [[], []];
  const stage = context[2]
    ? stages.find(
        (s) => s.id === context[2] && s.competitionId === competition?.id,
      )
    : null;
  if (context[2] && !stage) return null;
  const ids = stages.map((s) => s.id);
  const groups = ids.length
    ? await db
        .select()
        .from(s.groups)
        .where(
          and(
            eq(s.groups.organizationId, organization.id),
            inArray(s.groups.stageId, ids),
          ),
        )
        .orderBy(asc(s.groups.order), asc(s.groups.name))
    : [];
  const group = context[3]
    ? groups.find((g) => g.id === context[3] && g.stageId === stage?.id)
    : null;
  if (context[3] && !group) return null;
  const selectedIds = stage
    ? [stage.id]
    : competition
      ? stages
          .filter((s) => s.competitionId === competition.id)
          .map((s) => s.id)
      : ids;
  const [sports, publications, latestRuns] = await Promise.all([
    getSportsSummary(db, organization.id, selectedIds),
    getPublications(db, organization.id, season?.id, competition?.id),
    db
      .select({ appliedAt: s.importRuns.appliedAt })
      .from(s.importRuns)
      .where(
        and(
          eq(s.importRuns.organizationId, organization.id),
          eq(s.importRuns.status, 'accepted'),
          isNotNull(s.importRuns.appliedAt),
        ),
      )
      .orderBy(desc(s.importRuns.appliedAt))
      .limit(1),
  ]);
  if (group) {
    sports.scorers = sports.scorers.filter(
      ({ snapshot }) => snapshot.groupId === group.id,
    );
    sports.matches = sports.matches.filter(
      ({ match }) => match.groupId === group.id,
    );
    sports.snapshots = sports.snapshots.filter(
      ({ snapshot }) => snapshot.groupId === group.id,
    );
    sports.participants = sports.participants.filter(
      (p) => p.groupId === group.id,
    );
    sports.byes = sports.byes.filter(({ bye }) => bye.groupId === group.id);
    const participantIds = new Set(sports.participants.map((p) => p.id));
    sports.adjustments = sports.adjustments.filter(({ adjustment }) =>
      participantIds.has(adjustment.participantId),
    );
  }
  return {
    lastApplied: latestRuns[0]?.appliedAt ?? null,
    publications,
    organizations,
    catalog: {
      organization,
      seasons,
      selectedSeason: season ?? null,
      competitions,
      selectedCompetition: competition ?? null,
      divisions,
      stages,
      groups,
    },
    season: season ?? null,
    competition: competition ?? null,
    stage: stage ?? null,
    group: group ?? null,
    stages,
    divisions,
    groups,
    sports,
  };
}
export type PortalData = NonNullable<Awaited<ReturnType<typeof loadPortal>>>;
