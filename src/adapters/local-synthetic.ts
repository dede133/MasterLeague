/** Demonstration adapter only. No HTTP, OCR, organization branches or DB writes. */
import { createFixtures } from '../db/fixtures';
import {
  importSchema,
  type EntityType,
  type ImportFile,
} from '../modules/imports/contract';

const fields: Record<EntityType, string[]> = {
  tie: [],
  document: [],
  bulletin: [],
  sanction: [],
  recognition: [],
  organizationInfo: [],
  season: ['slug', 'label', 'startsOn', 'endsOn'],
  competition: [
    'slug',
    'name',
    'winPoints',
    'drawPoints',
    'lossPoints',
    'tieBreakers',
  ],
  division: ['slug', 'name', 'order'],
  stage: ['name', 'order', 'kind'],
  group: ['name', 'order'],
  team: ['slug', 'name'],
  facility: ['name'],
  pitch: ['name'],
  entry: [],
  participant: [],
  round: ['label', 'order'],
  match: [
    'homeSlot',
    'awaySlot',
    'scheduledDate',
    'scheduledTime',
    'timezone',
    'dateRaw',
    'status',
  ],
  bye: [],
  adjustment: ['points', 'reason', 'effectiveRoundOrder'],
  ranking: ['kind', 'throughRoundOrder', 'publishedAt'],
  standing: [
    'rank',
    'played',
    'won',
    'drawn',
    'lost',
    'goalsFor',
    'goalsAgainst',
    'goalDifference',
    'points',
  ],
  scorer: ['displayName', 'sourcePlayerKey', 'rank', 'goals'],
};
const links: Partial<Record<EntityType, Record<string, string>>> = {
  competition: { season: 'seasonId' },
  stage: { division: 'divisionId' },
  group: { stage: 'stageId' },
  pitch: { facility: 'facilityId' },
  entry: { team: 'teamId' },
  participant: { stage: 'stageId', entry: 'entryId', group: 'groupId' },
  round: { stage: 'stageId' },
  match: {
    stage: 'stageId',
    group: 'groupId',
    round: 'roundId',
    home: 'homeParticipantId',
    away: 'awayParticipantId',
    pitch: 'pitchId',
  },
  bye: {
    stage: 'stageId',
    group: 'groupId',
    round: 'roundId',
    participant: 'participantId',
  },
  adjustment: { stage: 'stageId', participant: 'participantId' },
  ranking: { stage: 'stageId', group: 'groupId' },
  standing: {
    stage: 'stageId',
    snapshot: 'snapshotId',
    participant: 'participantId',
  },
  scorer: {
    stage: 'stageId',
    snapshot: 'snapshotId',
    participant: 'participantId',
  },
};
const scoped = new Set<EntityType>([
  'division',
  'stage',
  'group',
  'entry',
  'participant',
  'round',
  'match',
  'bye',
  'adjustment',
  'ranking',
  'standing',
  'scorer',
]);
export function adaptSyntheticFixtures(
  slug: string,
  adoptExisting = false,
): ImportFile {
  const fixtures = createFixtures();
  const organization = fixtures.organizations.find((org) => org.slug === slug);
  if (!organization) throw new Error('Unknown local synthetic organization');
  const source = fixtures.sources.find(
    (source) => source.organizationId === organization.id,
  )!;
  const collections: Record<EntityType, Record<string, unknown>[]> = {
    tie: [],
    document: [],
    bulletin: [],
    sanction: [],
    recognition: [],
    organizationInfo: [],
    season: fixtures.seasons,
    competition: fixtures.competitions,
    division: fixtures.divisions,
    stage: fixtures.stages,
    group: fixtures.groups,
    team: fixtures.teams,
    facility: fixtures.facilities,
    pitch: fixtures.pitches,
    entry: fixtures.entries,
    participant: fixtures.stageEntries,
    round: fixtures.rounds,
    match: fixtures.matches,
    bye: fixtures.byes,
    adjustment: fixtures.pointAdjustments,
    ranking: fixtures.rankingSnapshots,
    standing: fixtures.standingRows,
    scorer: fixtures.scorerRows,
  };
  const records: unknown[] = [];
  for (const [type, list] of Object.entries(collections) as [
    EntityType,
    Record<string, unknown>[],
  ][])
    for (const row of list) {
      if (row.organizationId !== organization.id) continue;
      const data: Record<string, unknown> = {};
      for (const field of fields[type]) data[field] = row[field] ?? null;
      for (const [field, column] of Object.entries(links[type] ?? {}))
        data[field] = row[column] ? { externalId: row[column] } : null;
      if (type === 'match')
        data.result =
          row.status === 'finished'
            ? { homeGoals: row.homeGoals, awayGoals: row.awayGoals }
            : null;
      const competitionId =
        row.competitionId ??
        fixtures.stages.find((stage) => stage.id === row.stageId)
          ?.competitionId;
      records.push({
        type,
        externalId: row.id,
        ...(adoptExisting ? { targetId: row.id } : {}),
        ...(scoped.has(type)
          ? { competition: { externalId: competitionId } }
          : {}),
        locator: `fixtures/${type}/${row.id}`,
        data,
      });
    }
  const aliases = fixtures.competitions
    .filter((competition) => competition.organizationId === organization.id)
    .map((competition) => {
      const entry = fixtures.entries.find(
        (entry) => entry.competitionId === competition.id,
      )!;
      const team = fixtures.teams.find((team) => team.id === entry.teamId)!;
      return {
        competition: { externalId: competition.id },
        name: `Alias ${team.name}`,
        team: { externalId: team.id },
        locator: `fixtures/aliases/${competition.id}/${team.id}`,
      };
    });
  return importSchema.parse({
    version: 1,
    organization: {
      slug: organization.slug,
      ...(adoptExisting ? { targetId: organization.id } : {}),
      data: {
        name: organization.name,
        timezone: organization.timezone,
        locale: organization.locale,
        dataKind: 'synthetic',
        branding: organization.branding,
      },
    },
    source: {
      key: 'synthetic-fixtures-v1',
      ...(adoptExisting ? { targetId: source.id } : {}),
      name: source.name,
      adapter: 'local-synthetic-fixtures',
      adapterVersion: '1',
      uri: 'fixture:src/db/fixtures.ts#v1',
      dataKind: 'synthetic',
      permission: 'synthetic',
    },
    observedAt: '2099-01-01T00:00:00Z',
    records,
    aliases,
  });
}
