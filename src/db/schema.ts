import { sql } from 'drizzle-orm';
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  date,
  time,
  timestamp,
  jsonb,
  unique,
  index,
  check,
  foreignKey,
} from 'drizzle-orm/pg-core';
import type { Rules } from '../modules/competitions/contracts';

export const dataKind = pgEnum('data_kind', ['official', 'synthetic']);
export const matchStatus = pgEnum('match_status', [
  'pending',
  'finished',
  'postponed',
  'cancelled',
]);
export const stageKind = pgEnum('stage_kind', [
  'round_robin',
  'groups',
  'knockout',
]);
export const rankingKind = pgEnum('ranking_kind', ['standings', 'scorers']);

export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  timezone: text('timezone').notNull(),
  locale: text('locale').notNull(),
  dataKind: dataKind('data_kind').notNull(),
  branding: jsonb('branding').$type<{
    primaryColor?: string;
    logoUrl?: string;
  }>(),
});

const base = () => ({
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id')
    .notNull()
    .references(() => organizations.id),
});
const stageColumns = () => ({ ...base(), stageId: uuid('stage_id').notNull() });

export const seasons = pgTable(
  'seasons',
  {
    ...base(),
    slug: text('slug').notNull(),
    label: text('label').notNull(),
    startsOn: date('starts_on'),
    endsOn: date('ends_on'),
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique().on(t.organizationId, t.slug),
    check(
      'season_date_order',
      sql`${t.startsOn} IS NULL OR ${t.endsOn} IS NULL OR ${t.startsOn} <= ${t.endsOn}`,
    ),
  ],
);

export const competitions = pgTable(
  'competitions',
  {
    ...base(),
    seasonId: uuid('season_id').notNull(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    winPoints: integer('win_points').notNull(),
    drawPoints: integer('draw_points').notNull(),
    lossPoints: integer('loss_points').notNull(),
    tieBreakers: text('tie_breakers').array().$type<Rules['tieBreakers']>(),
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique().on(t.organizationId, t.seasonId, t.slug),
    foreignKey({
      columns: [t.organizationId, t.seasonId],
      foreignColumns: [seasons.organizationId, seasons.id],
    }),
    index().on(t.organizationId, t.seasonId),
    check(
      'supported_tie_breakers',
      sql`${t.tieBreakers} IS NULL OR ${t.tieBreakers} <@ ARRAY['goalDifference','goalsFor','goalsAgainst','wins']::text[]`,
    ),
  ],
);

export const divisions = pgTable(
  'divisions',
  {
    ...base(),
    competitionId: uuid('competition_id').notNull(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    order: integer('sort_order').notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.competitionId, t.id),
    unique().on(t.competitionId, t.slug),
    foreignKey({
      columns: [t.organizationId, t.competitionId],
      foreignColumns: [competitions.organizationId, competitions.id],
    }),
  ],
);

export const stages = pgTable(
  'stages',
  {
    ...base(),
    competitionId: uuid('competition_id').notNull(),
    divisionId: uuid('division_id'),
    name: text('name').notNull(),
    order: integer('sort_order').notNull(),
    kind: stageKind('kind').notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique().on(t.organizationId, t.competitionId, t.id),
    foreignKey({
      columns: [t.organizationId, t.competitionId],
      foreignColumns: [competitions.organizationId, competitions.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.competitionId, t.divisionId],
      foreignColumns: [
        divisions.organizationId,
        divisions.competitionId,
        divisions.id,
      ],
    }),
    index().on(t.organizationId, t.competitionId),
  ],
);

export const groups = pgTable(
  'groups',
  {
    ...stageColumns(),
    name: text('name').notNull(),
    order: integer('sort_order').notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.stageId, t.id),
    unique().on(t.stageId, t.name),
    foreignKey({
      columns: [t.organizationId, t.stageId],
      foreignColumns: [stages.organizationId, stages.id],
    }),
  ],
);

export const teams = pgTable(
  'teams',
  {
    ...base(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique().on(t.organizationId, t.slug),
  ],
);

export const entries = pgTable(
  'entries',
  {
    ...base(),
    competitionId: uuid('competition_id').notNull(),
    teamId: uuid('team_id').notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.competitionId, t.id),
    unique().on(t.competitionId, t.teamId),
    foreignKey({
      columns: [t.organizationId, t.competitionId],
      foreignColumns: [competitions.organizationId, competitions.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.teamId],
      foreignColumns: [teams.organizationId, teams.id],
    }),
    index().on(t.organizationId, t.teamId),
  ],
);

export const stageEntries = pgTable(
  'stage_entries',
  {
    ...stageColumns(),
    competitionId: uuid('competition_id').notNull(),
    entryId: uuid('entry_id').notNull(),
    groupId: uuid('group_id'),
  },
  (t) => [
    unique().on(t.organizationId, t.stageId, t.id),
    unique().on(t.stageId, t.entryId),
    foreignKey({
      columns: [t.organizationId, t.competitionId, t.stageId],
      foreignColumns: [stages.organizationId, stages.competitionId, stages.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.competitionId, t.entryId],
      foreignColumns: [
        entries.organizationId,
        entries.competitionId,
        entries.id,
      ],
    }),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.groupId],
      foreignColumns: [groups.organizationId, groups.stageId, groups.id],
    }),
    index().on(t.organizationId, t.stageId, t.groupId),
  ],
);

export const facilities = pgTable(
  'facilities',
  {
    ...base(),
    name: text('name').notNull(),
  },
  (t) => [unique().on(t.organizationId, t.id)],
);

export const pitches = pgTable(
  'pitches',
  {
    ...base(),
    facilityId: uuid('facility_id').notNull(),
    name: text('name').notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique().on(t.facilityId, t.name),
    foreignKey({
      columns: [t.organizationId, t.facilityId],
      foreignColumns: [facilities.organizationId, facilities.id],
    }),
  ],
);

export const sources = pgTable(
  'sources',
  {
    ...base(),
    key: text('source_key'),
    name: text('name').notNull(),
    adapter: text('adapter').notNull(),
    uri: text('uri').notNull(),
    dataKind: dataKind('data_kind').notNull(),
    permission: text('permission', {
      enum: ['synthetic', 'pending', 'authorized'],
    }).notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.key),
    unique().on(t.organizationId, t.id),
    check(
      'source_permission_value',
      sql`${t.permission} IN ('synthetic','pending','authorized')`,
    ),
  ],
);

export const importRuns = pgTable(
  'import_runs',
  {
    ...base(),
    sourceId: uuid('source_id').notNull(),
    adapterVersion: text('adapter_version').notNull(),
    inputHash: text('input_hash'),
    appliedAt: timestamp('applied_at', { withTimezone: true }),
    report: jsonb('report').$type<Record<string, unknown>>(),
    observedAt: timestamp('observed_at', { withTimezone: true }).notNull(),
    status: text('status', {
      enum: ['pending', 'accepted', 'failed'],
    }).notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    foreignKey({
      columns: [t.organizationId, t.sourceId],
      foreignColumns: [sources.organizationId, sources.id],
    }),
    check(
      'import_status_value',
      sql`${t.status} IN ('pending','accepted','failed')`,
    ),
    index().on(t.organizationId, t.sourceId, t.observedAt),
  ],
);

export const evidence = pgTable(
  'evidence',
  {
    ...base(),
    importRunId: uuid('import_run_id').notNull(),
    locator: text('locator').notNull(),
    original: jsonb('original').$type<Record<string, unknown>>(),
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    unique().on(t.importRunId, t.locator),
    foreignKey({
      columns: [t.organizationId, t.importRunId],
      foreignColumns: [importRuns.organizationId, importRuns.id],
    }),
  ],
);

export const rounds = pgTable(
  'rounds',
  {
    ...stageColumns(),
    label: text('label').notNull(),
    order: integer('sort_order').notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.stageId, t.id),
    unique().on(t.stageId, t.order),
    foreignKey({
      columns: [t.organizationId, t.stageId],
      foreignColumns: [stages.organizationId, stages.id],
    }),
    check('positive_round_order', sql`${t.order} > 0`),
  ],
);

export const matches = pgTable(
  'matches',
  {
    ...stageColumns(),
    groupId: uuid('group_id'),
    roundId: uuid('round_id').notNull(),
    homeParticipantId: uuid('home_participant_id'),
    awayParticipantId: uuid('away_participant_id'),
    homeSlot: text('home_slot'),
    awaySlot: text('away_slot'),
    scheduledDate: date('scheduled_date'),
    scheduledTime: time('scheduled_time'),
    timezone: text('timezone').notNull(),
    dateRaw: text('date_raw'),
    pitchId: uuid('pitch_id'),
    status: matchStatus('status').notNull(),
    homeGoals: integer('home_goals'),
    awayGoals: integer('away_goals'),
    evidenceId: uuid('evidence_id').notNull(),
    resultEvidenceId: uuid('result_evidence_id'),
  },
  (t) => [
    unique().on(t.organizationId, t.id),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.roundId],
      foreignColumns: [rounds.organizationId, rounds.stageId, rounds.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.groupId],
      foreignColumns: [groups.organizationId, groups.stageId, groups.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.homeParticipantId],
      foreignColumns: [
        stageEntries.organizationId,
        stageEntries.stageId,
        stageEntries.id,
      ],
    }),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.awayParticipantId],
      foreignColumns: [
        stageEntries.organizationId,
        stageEntries.stageId,
        stageEntries.id,
      ],
    }),
    foreignKey({
      columns: [t.organizationId, t.pitchId],
      foreignColumns: [pitches.organizationId, pitches.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.evidenceId],
      foreignColumns: [evidence.organizationId, evidence.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.resultEvidenceId],
      foreignColumns: [evidence.organizationId, evidence.id],
    }),
    check(
      'different_opponents',
      sql`${t.homeParticipantId} IS NULL OR ${t.awayParticipantId} IS NULL OR ${t.homeParticipantId} <> ${t.awayParticipantId}`,
    ),
    check(
      'confirmed_result_state',
      sql`(${t.status} = 'finished' AND ${t.homeParticipantId} IS NOT NULL AND ${t.awayParticipantId} IS NOT NULL AND ${t.homeGoals} IS NOT NULL AND ${t.awayGoals} IS NOT NULL AND ${t.homeGoals} >= 0 AND ${t.awayGoals} >= 0 AND ${t.resultEvidenceId} IS NOT NULL) OR (${t.status} <> 'finished' AND ${t.homeGoals} IS NULL AND ${t.awayGoals} IS NULL AND ${t.resultEvidenceId} IS NULL)`,
    ),
    index().on(t.organizationId, t.stageId, t.groupId, t.roundId),
    index().on(t.organizationId, t.scheduledDate),
  ],
);

export const byes = pgTable(
  'byes',
  {
    ...stageColumns(),
    groupId: uuid('group_id'),
    roundId: uuid('round_id').notNull(),
    participantId: uuid('participant_id').notNull(),
    evidenceId: uuid('evidence_id').notNull(),
  },
  (t) => [
    unique().on(t.roundId, t.participantId),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.roundId],
      foreignColumns: [rounds.organizationId, rounds.stageId, rounds.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.groupId],
      foreignColumns: [groups.organizationId, groups.stageId, groups.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.participantId],
      foreignColumns: [
        stageEntries.organizationId,
        stageEntries.stageId,
        stageEntries.id,
      ],
    }),
    foreignKey({
      columns: [t.organizationId, t.evidenceId],
      foreignColumns: [evidence.organizationId, evidence.id],
    }),
  ],
);

export const pointAdjustments = pgTable(
  'point_adjustments',
  {
    ...stageColumns(),
    participantId: uuid('participant_id').notNull(),
    points: integer('points').notNull(),
    reason: text('reason').notNull(),
    effectiveRoundOrder: integer('effective_round_order').notNull(),
    evidenceId: uuid('evidence_id').notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.organizationId, t.stageId, t.participantId],
      foreignColumns: [
        stageEntries.organizationId,
        stageEntries.stageId,
        stageEntries.id,
      ],
    }),
    foreignKey({
      columns: [t.organizationId, t.evidenceId],
      foreignColumns: [evidence.organizationId, evidence.id],
    }),
    check('adjustment_reason_required', sql`length(trim(${t.reason})) > 0`),
    check('positive_effective_round', sql`${t.effectiveRoundOrder} > 0`),
    index().on(t.organizationId, t.stageId, t.participantId),
  ],
);

export const rankingSnapshots = pgTable(
  'ranking_snapshots',
  {
    ...stageColumns(),
    groupId: uuid('group_id'),
    kind: rankingKind('kind').notNull(),
    throughRoundOrder: integer('through_round_order'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    evidenceId: uuid('evidence_id').notNull(),
  },
  (t) => [
    unique().on(t.organizationId, t.stageId, t.id),
    foreignKey({
      columns: [t.organizationId, t.stageId],
      foreignColumns: [stages.organizationId, stages.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.groupId],
      foreignColumns: [groups.organizationId, groups.stageId, groups.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.evidenceId],
      foreignColumns: [evidence.organizationId, evidence.id],
    }),
    check(
      'positive_snapshot_cutoff',
      sql`${t.throughRoundOrder} IS NULL OR ${t.throughRoundOrder} > 0`,
    ),
    index().on(t.organizationId, t.stageId, t.kind),
  ],
);

export const standingRows = pgTable(
  'standing_rows',
  {
    ...stageColumns(),
    snapshotId: uuid('snapshot_id').notNull(),
    participantId: uuid('participant_id').notNull(),
    rank: integer('rank'),
    played: integer('played'),
    won: integer('won'),
    drawn: integer('drawn'),
    lost: integer('lost'),
    goalsFor: integer('goals_for'),
    goalsAgainst: integer('goals_against'),
    goalDifference: integer('goal_difference'),
    points: integer('points'),
    evidenceId: uuid('evidence_id').notNull(),
  },
  (t) => [
    unique().on(t.snapshotId, t.participantId),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.snapshotId],
      foreignColumns: [
        rankingSnapshots.organizationId,
        rankingSnapshots.stageId,
        rankingSnapshots.id,
      ],
    }),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.participantId],
      foreignColumns: [
        stageEntries.organizationId,
        stageEntries.stageId,
        stageEntries.id,
      ],
    }),
    foreignKey({
      columns: [t.organizationId, t.evidenceId],
      foreignColumns: [evidence.organizationId, evidence.id],
    }),
    check(
      'nonnegative_published_counts',
      sql`(${t.rank} IS NULL OR ${t.rank} > 0) AND (${t.played} IS NULL OR ${t.played} >= 0) AND (${t.won} IS NULL OR ${t.won} >= 0) AND (${t.drawn} IS NULL OR ${t.drawn} >= 0) AND (${t.lost} IS NULL OR ${t.lost} >= 0) AND (${t.goalsFor} IS NULL OR ${t.goalsFor} >= 0) AND (${t.goalsAgainst} IS NULL OR ${t.goalsAgainst} >= 0)`,
    ),
  ],
);

export const scorerRows = pgTable(
  'scorer_rows',
  {
    ...stageColumns(),
    snapshotId: uuid('snapshot_id').notNull(),
    participantId: uuid('participant_id'),
    displayName: text('display_name').notNull(),
    sourcePlayerKey: text('source_player_key'),
    rank: integer('rank'),
    goals: integer('goals').notNull(),
    evidenceId: uuid('evidence_id').notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.organizationId, t.stageId, t.snapshotId],
      foreignColumns: [
        rankingSnapshots.organizationId,
        rankingSnapshots.stageId,
        rankingSnapshots.id,
      ],
    }),
    foreignKey({
      columns: [t.organizationId, t.stageId, t.participantId],
      foreignColumns: [
        stageEntries.organizationId,
        stageEntries.stageId,
        stageEntries.id,
      ],
    }),
    foreignKey({
      columns: [t.organizationId, t.evidenceId],
      foreignColumns: [evidence.organizationId, evidence.id],
    }),
    check(
      'valid_scorer_counts',
      sql`${t.goals} >= 0 AND (${t.rank} IS NULL OR ${t.rank} > 0)`,
    ),
    index().on(t.snapshotId),
  ],
);

// Durable source identities, separate from sporting IDs. Polymorphic targets are
// checked against the typed registry and organization/competition scope by B02.
export const externalIdentities = pgTable(
  'external_identities',
  {
    ...base(),
    sourceId: uuid('source_id').notNull(),
    entityType: text('entity_type').notNull(),
    competitionId: uuid('competition_id'),
    externalId: text('external_id').notNull(),
    targetId: uuid('target_id').notNull(),
    evidenceId: uuid('evidence_id').notNull(),
  },
  (t) => [
    unique('external_identity_key_unique')
      .on(
        t.organizationId,
        t.sourceId,
        t.entityType,
        t.competitionId,
        t.externalId,
      )
      .nullsNotDistinct(),
    foreignKey({
      columns: [t.organizationId, t.sourceId],
      foreignColumns: [sources.organizationId, sources.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.competitionId],
      foreignColumns: [competitions.organizationId, competitions.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.evidenceId],
      foreignColumns: [evidence.organizationId, evidence.id],
    }),
    index('external_identity_target_idx').on(t.organizationId, t.targetId),
    check(
      'identity_entity_type',
      sql`${t.entityType} IN ('season','competition','division','stage','group','team','facility','pitch','entry','participant','round','match','bye','adjustment','ranking','standing','scorer')`,
    ),
  ],
);

export const teamAliases = pgTable(
  'team_aliases',
  {
    ...base(),
    sourceId: uuid('source_id').notNull(),
    competitionId: uuid('competition_id').notNull(),
    teamId: uuid('team_id').notNull(),
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    evidenceId: uuid('evidence_id').notNull(),
  },
  (t) => [
    unique('alias_binding_unique').on(
      t.organizationId,
      t.sourceId,
      t.competitionId,
      t.normalizedName,
      t.teamId,
    ),
    foreignKey({
      columns: [t.organizationId, t.sourceId],
      foreignColumns: [sources.organizationId, sources.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.competitionId],
      foreignColumns: [competitions.organizationId, competitions.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.teamId],
      foreignColumns: [teams.organizationId, teams.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.evidenceId],
      foreignColumns: [evidence.organizationId, evidence.id],
    }),
    index('alias_lookup_idx').on(
      t.organizationId,
      t.sourceId,
      t.competitionId,
      t.normalizedName,
    ),
  ],
);
