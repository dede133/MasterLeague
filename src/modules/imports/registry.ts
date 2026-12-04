import type { PgTable } from 'drizzle-orm/pg-core';
import * as tables from '../../db/schema';
import type { EntityType } from './contract';

type Link = { type: EntityType; column: string; nullable?: boolean };
type Definition = {
  table: PgTable;
  scoped: boolean;
  required: string[];
  nullable: string[];
  links: Record<string, Link>;
  immutable: string[];
  evidence: boolean;
};
function definition(
  table: PgTable,
  scoped: boolean,
  required: string[],
  nullable: string[] = [],
  links: Record<string, Link> = {},
  immutable: string[] = [],
  evidence = false,
): Definition {
  return { table, scoped, required, nullable, links, immutable, evidence };
}
const stage = { type: 'stage', column: 'stageId' } as const;
const group = { type: 'group', column: 'groupId', nullable: true } as const;
const participant = { type: 'participant', column: 'participantId' } as const;
export const registry: Record<EntityType, Definition> = {
  season: definition(
    tables.seasons,
    false,
    ['slug', 'label'],
    ['startsOn', 'endsOn'],
  ),
  competition: definition(
    tables.competitions,
    false,
    ['seasonId', 'slug', 'name', 'winPoints', 'drawPoints', 'lossPoints'],
    ['tieBreakers'],
    { season: { type: 'season', column: 'seasonId' } },
    ['seasonId'],
  ),
  division: definition(tables.divisions, true, [
    'competitionId',
    'slug',
    'name',
    'order',
  ]),
  stage: definition(
    tables.stages,
    true,
    ['competitionId', 'name', 'order', 'kind'],
    ['divisionId'],
    { division: { type: 'division', column: 'divisionId', nullable: true } },
  ),
  group: definition(
    tables.groups,
    true,
    ['stageId', 'name', 'order'],
    [],
    { stage },
    ['stageId'],
  ),
  team: definition(tables.teams, false, ['slug', 'name']),
  facility: definition(tables.facilities, false, ['name']),
  pitch: definition(tables.pitches, false, ['facilityId', 'name'], [], {
    facility: { type: 'facility', column: 'facilityId' },
  }),
  entry: definition(
    tables.entries,
    true,
    ['competitionId', 'teamId'],
    [],
    { team: { type: 'team', column: 'teamId' } },
    ['teamId'],
  ),
  participant: definition(
    tables.stageEntries,
    true,
    ['competitionId', 'stageId', 'entryId'],
    ['groupId'],
    { stage, entry: { type: 'entry', column: 'entryId' }, group },
    ['stageId', 'entryId', 'groupId'],
  ),
  round: definition(
    tables.rounds,
    true,
    ['stageId', 'label', 'order'],
    [],
    { stage },
    ['stageId'],
  ),
  match: definition(
    tables.matches,
    true,
    ['stageId', 'roundId', 'timezone', 'status'],
    [
      'groupId',
      'homeParticipantId',
      'awayParticipantId',
      'homeSlot',
      'awaySlot',
      'scheduledDate',
      'scheduledTime',
      'dateRaw',
      'pitchId',
      'homeGoals',
      'awayGoals',
      'resultEvidenceId',
    ],
    {
      stage,
      group,
      round: { type: 'round', column: 'roundId' },
      home: {
        type: 'participant',
        column: 'homeParticipantId',
        nullable: true,
      },
      away: {
        type: 'participant',
        column: 'awayParticipantId',
        nullable: true,
      },
      pitch: { type: 'pitch', column: 'pitchId', nullable: true },
    },
    ['stageId', 'groupId'],
    true,
  ),
  bye: definition(
    tables.byes,
    true,
    ['stageId', 'roundId', 'participantId'],
    ['groupId'],
    { stage, group, round: { type: 'round', column: 'roundId' }, participant },
    ['stageId', 'groupId'],
    true,
  ),
  adjustment: definition(
    tables.pointAdjustments,
    true,
    ['stageId', 'participantId', 'points', 'reason', 'effectiveRoundOrder'],
    [],
    { stage, participant },
    ['stageId', 'participantId'],
    true,
  ),
  ranking: definition(
    tables.rankingSnapshots,
    true,
    ['stageId', 'kind'],
    ['groupId', 'throughRoundOrder', 'publishedAt'],
    { stage, group },
    ['stageId', 'groupId', 'kind'],
    true,
  ),
  standing: definition(
    tables.standingRows,
    true,
    ['stageId', 'snapshotId', 'participantId'],
    [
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
    { stage, snapshot: { type: 'ranking', column: 'snapshotId' }, participant },
    ['stageId', 'snapshotId', 'participantId'],
    true,
  ),
  scorer: definition(
    tables.scorerRows,
    true,
    ['stageId', 'snapshotId', 'displayName', 'goals'],
    ['participantId', 'sourcePlayerKey', 'rank'],
    {
      stage,
      snapshot: { type: 'ranking', column: 'snapshotId' },
      participant: { ...participant, nullable: true },
    },
    ['stageId', 'snapshotId'],
    true,
  ),
};
