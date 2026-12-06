import { and, asc, eq } from 'drizzle-orm';
import type { Database } from './client';
import {
  competitions,
  divisions,
  groups,
  organizations,
  seasons,
  stages,
} from './schema';

export function listOrganizations(db: Database) {
  return db
    .select({
      id: organizations.id,
      slug: organizations.slug,
      name: organizations.name,
      dataKind: organizations.dataKind,
      branding: organizations.branding,
    })
    .from(organizations)
    .orderBy(asc(organizations.name));
}

/** All dependent reads include organization scope, even when IDs are globally unique. */
export async function getOrganizationCatalog(
  db: Database,
  organizationSlug: string,
  seasonId?: string,
  competitionId?: string,
) {
  const [organization] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.slug, organizationSlug))
    .limit(1);
  if (!organization) return null;
  const seasonList = await db
    .select()
    .from(seasons)
    .where(eq(seasons.organizationId, organization.id))
    .orderBy(asc(seasons.label));
  const selectedSeason = seasonId
    ? seasonList.find((s) => s.id === seasonId)
    : seasonList[0];
  const competitionList = selectedSeason
    ? await db
        .select()
        .from(competitions)
        .where(
          and(
            eq(competitions.organizationId, organization.id),
            eq(competitions.seasonId, selectedSeason.id),
          ),
        )
        .orderBy(asc(competitions.name))
    : [];
  const selectedCompetition = competitionId
    ? competitionList.find((c) => c.id === competitionId)
    : competitionList[0];
  const divisionList = selectedCompetition
    ? await db
        .select()
        .from(divisions)
        .where(
          and(
            eq(divisions.organizationId, organization.id),
            eq(divisions.competitionId, selectedCompetition.id),
          ),
        )
        .orderBy(asc(divisions.order), asc(divisions.name))
    : [];
  const stageList = selectedCompetition
    ? await db
        .select()
        .from(stages)
        .where(
          and(
            eq(stages.organizationId, organization.id),
            eq(stages.competitionId, selectedCompetition.id),
          ),
        )
        .orderBy(asc(stages.order), asc(stages.name))
    : [];
  const groupList = selectedCompetition
    ? await db
        .select({ id: groups.id, stageId: groups.stageId, name: groups.name })
        .from(groups)
        .innerJoin(stages, eq(groups.stageId, stages.id))
        .where(
          and(
            eq(groups.organizationId, organization.id),
            eq(stages.organizationId, organization.id),
            eq(stages.competitionId, selectedCompetition.id),
          ),
        )
        .orderBy(asc(groups.order), asc(groups.name))
    : [];
  return {
    organization,
    seasons: seasonList,
    selectedSeason: selectedSeason ?? null,
    competitions: competitionList,
    selectedCompetition: selectedCompetition ?? null,
    divisions: divisionList,
    stages: stageList,
    groups: groupList,
  };
}
