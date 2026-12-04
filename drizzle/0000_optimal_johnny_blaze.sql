CREATE TYPE "public"."data_kind" AS ENUM('official', 'synthetic');--> statement-breakpoint
CREATE TYPE "public"."match_status" AS ENUM('pending', 'finished', 'postponed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."ranking_kind" AS ENUM('standings', 'scorers');--> statement-breakpoint
CREATE TYPE "public"."stage_kind" AS ENUM('round_robin', 'groups', 'knockout');--> statement-breakpoint
CREATE TABLE "byes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"group_id" uuid,
	"round_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "byes_round_id_participant_id_unique" UNIQUE("round_id","participant_id")
);
--> statement-breakpoint
CREATE TABLE "competitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"season_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"win_points" integer NOT NULL,
	"draw_points" integer NOT NULL,
	"loss_points" integer NOT NULL,
	"tie_breakers" text[],
	CONSTRAINT "competitions_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "competitions_organization_id_season_id_slug_unique" UNIQUE("organization_id","season_id","slug"),
	CONSTRAINT "supported_tie_breakers" CHECK ("competitions"."tie_breakers" IS NULL OR "competitions"."tie_breakers" <@ ARRAY['goalDifference','goalsFor','goalsAgainst','wins']::text[])
);
--> statement-breakpoint
CREATE TABLE "divisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"competition_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "divisions_organization_id_competition_id_id_unique" UNIQUE("organization_id","competition_id","id"),
	CONSTRAINT "divisions_competition_id_slug_unique" UNIQUE("competition_id","slug")
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"competition_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	CONSTRAINT "entries_organization_id_competition_id_id_unique" UNIQUE("organization_id","competition_id","id"),
	CONSTRAINT "entries_competition_id_team_id_unique" UNIQUE("competition_id","team_id")
);
--> statement-breakpoint
CREATE TABLE "evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"import_run_id" uuid NOT NULL,
	"locator" text NOT NULL,
	"original" jsonb,
	CONSTRAINT "evidence_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "evidence_import_run_id_locator_unique" UNIQUE("import_run_id","locator")
);
--> statement-breakpoint
CREATE TABLE "facilities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "facilities_organization_id_id_unique" UNIQUE("organization_id","id")
);
--> statement-breakpoint
CREATE TABLE "groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "groups_organization_id_stage_id_id_unique" UNIQUE("organization_id","stage_id","id"),
	CONSTRAINT "groups_stage_id_name_unique" UNIQUE("stage_id","name")
);
--> statement-breakpoint
CREATE TABLE "import_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"source_id" uuid NOT NULL,
	"adapter_version" text NOT NULL,
	"input_hash" text,
	"observed_at" timestamp with time zone NOT NULL,
	"status" text NOT NULL,
	CONSTRAINT "import_runs_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "import_status_value" CHECK ("import_runs"."status" IN ('pending','accepted','failed'))
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"group_id" uuid,
	"round_id" uuid NOT NULL,
	"home_participant_id" uuid,
	"away_participant_id" uuid,
	"home_slot" text,
	"away_slot" text,
	"scheduled_date" date,
	"scheduled_time" time,
	"timezone" text NOT NULL,
	"date_raw" text,
	"pitch_id" uuid,
	"status" "match_status" NOT NULL,
	"home_goals" integer,
	"away_goals" integer,
	"evidence_id" uuid NOT NULL,
	"result_evidence_id" uuid,
	CONSTRAINT "matches_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "different_opponents" CHECK ("matches"."home_participant_id" IS NULL OR "matches"."away_participant_id" IS NULL OR "matches"."home_participant_id" <> "matches"."away_participant_id"),
	CONSTRAINT "confirmed_result_state" CHECK (("matches"."status" = 'finished' AND "matches"."home_participant_id" IS NOT NULL AND "matches"."away_participant_id" IS NOT NULL AND "matches"."home_goals" IS NOT NULL AND "matches"."away_goals" IS NOT NULL AND "matches"."home_goals" >= 0 AND "matches"."away_goals" >= 0 AND "matches"."result_evidence_id" IS NOT NULL) OR ("matches"."status" <> 'finished' AND "matches"."home_goals" IS NULL AND "matches"."away_goals" IS NULL AND "matches"."result_evidence_id" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"timezone" text NOT NULL,
	"locale" text NOT NULL,
	"data_kind" "data_kind" NOT NULL,
	"branding" jsonb,
	CONSTRAINT "organizations_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "pitches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"facility_id" uuid NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "pitches_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "pitches_facility_id_name_unique" UNIQUE("facility_id","name")
);
--> statement-breakpoint
CREATE TABLE "point_adjustments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"points" integer NOT NULL,
	"reason" text NOT NULL,
	"effective_round_order" integer NOT NULL,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "adjustment_reason_required" CHECK (length(trim("point_adjustments"."reason")) > 0),
	CONSTRAINT "positive_effective_round" CHECK ("point_adjustments"."effective_round_order" > 0)
);
--> statement-breakpoint
CREATE TABLE "ranking_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"group_id" uuid,
	"kind" "ranking_kind" NOT NULL,
	"through_round_order" integer,
	"published_at" timestamp with time zone,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "ranking_snapshots_organization_id_stage_id_id_unique" UNIQUE("organization_id","stage_id","id"),
	CONSTRAINT "positive_snapshot_cutoff" CHECK ("ranking_snapshots"."through_round_order" IS NULL OR "ranking_snapshots"."through_round_order" > 0)
);
--> statement-breakpoint
CREATE TABLE "rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"label" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "rounds_organization_id_stage_id_id_unique" UNIQUE("organization_id","stage_id","id"),
	CONSTRAINT "rounds_stage_id_sort_order_unique" UNIQUE("stage_id","sort_order"),
	CONSTRAINT "positive_round_order" CHECK ("rounds"."sort_order" > 0)
);
--> statement-breakpoint
CREATE TABLE "scorer_rows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"participant_id" uuid,
	"display_name" text NOT NULL,
	"source_player_key" text,
	"rank" integer,
	"goals" integer NOT NULL,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "valid_scorer_counts" CHECK ("scorer_rows"."goals" >= 0 AND ("scorer_rows"."rank" IS NULL OR "scorer_rows"."rank" > 0))
);
--> statement-breakpoint
CREATE TABLE "seasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"label" text NOT NULL,
	"starts_on" date,
	"ends_on" date,
	CONSTRAINT "seasons_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "seasons_organization_id_slug_unique" UNIQUE("organization_id","slug"),
	CONSTRAINT "season_date_order" CHECK ("seasons"."starts_on" IS NULL OR "seasons"."ends_on" IS NULL OR "seasons"."starts_on" <= "seasons"."ends_on")
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"adapter" text NOT NULL,
	"uri" text NOT NULL,
	"data_kind" "data_kind" NOT NULL,
	"permission" text NOT NULL,
	CONSTRAINT "sources_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "source_permission_value" CHECK ("sources"."permission" IN ('synthetic','pending','authorized'))
);
--> statement-breakpoint
CREATE TABLE "stage_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"competition_id" uuid NOT NULL,
	"entry_id" uuid NOT NULL,
	"group_id" uuid,
	CONSTRAINT "stage_entries_organization_id_stage_id_id_unique" UNIQUE("organization_id","stage_id","id"),
	CONSTRAINT "stage_entries_stage_id_entry_id_unique" UNIQUE("stage_id","entry_id")
);
--> statement-breakpoint
CREATE TABLE "stages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"competition_id" uuid NOT NULL,
	"division_id" uuid,
	"name" text NOT NULL,
	"sort_order" integer NOT NULL,
	"kind" "stage_kind" NOT NULL,
	CONSTRAINT "stages_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "stages_organization_id_competition_id_id_unique" UNIQUE("organization_id","competition_id","id")
);
--> statement-breakpoint
CREATE TABLE "standing_rows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"rank" integer,
	"played" integer,
	"won" integer,
	"drawn" integer,
	"lost" integer,
	"goals_for" integer,
	"goals_against" integer,
	"goal_difference" integer,
	"points" integer,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "standing_rows_snapshot_id_participant_id_unique" UNIQUE("snapshot_id","participant_id"),
	CONSTRAINT "nonnegative_published_counts" CHECK (("standing_rows"."rank" IS NULL OR "standing_rows"."rank" > 0) AND ("standing_rows"."played" IS NULL OR "standing_rows"."played" >= 0) AND ("standing_rows"."won" IS NULL OR "standing_rows"."won" >= 0) AND ("standing_rows"."drawn" IS NULL OR "standing_rows"."drawn" >= 0) AND ("standing_rows"."lost" IS NULL OR "standing_rows"."lost" >= 0) AND ("standing_rows"."goals_for" IS NULL OR "standing_rows"."goals_for" >= 0) AND ("standing_rows"."goals_against" IS NULL OR "standing_rows"."goals_against" >= 0))
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "teams_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "teams_organization_id_slug_unique" UNIQUE("organization_id","slug")
);
--> statement-breakpoint
ALTER TABLE "byes" ADD CONSTRAINT "byes_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "byes" ADD CONSTRAINT "byes_organization_id_stage_id_round_id_rounds_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","round_id") REFERENCES "public"."rounds"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "byes" ADD CONSTRAINT "byes_organization_id_stage_id_group_id_groups_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","group_id") REFERENCES "public"."groups"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "byes" ADD CONSTRAINT "byes_organization_id_stage_id_participant_id_stage_entries_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","participant_id") REFERENCES "public"."stage_entries"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "byes" ADD CONSTRAINT "byes_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_organization_id_season_id_seasons_organization_id_id_fk" FOREIGN KEY ("organization_id","season_id") REFERENCES "public"."seasons"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "divisions" ADD CONSTRAINT "divisions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "divisions" ADD CONSTRAINT "divisions_organization_id_competition_id_competitions_organization_id_id_fk" FOREIGN KEY ("organization_id","competition_id") REFERENCES "public"."competitions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_organization_id_competition_id_competitions_organization_id_id_fk" FOREIGN KEY ("organization_id","competition_id") REFERENCES "public"."competitions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_organization_id_team_id_teams_organization_id_id_fk" FOREIGN KEY ("organization_id","team_id") REFERENCES "public"."teams"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_organization_id_import_run_id_import_runs_organization_id_id_fk" FOREIGN KEY ("organization_id","import_run_id") REFERENCES "public"."import_runs"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facilities" ADD CONSTRAINT "facilities_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "groups" ADD CONSTRAINT "groups_organization_id_stage_id_stages_organization_id_id_fk" FOREIGN KEY ("organization_id","stage_id") REFERENCES "public"."stages"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_runs" ADD CONSTRAINT "import_runs_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_runs" ADD CONSTRAINT "import_runs_organization_id_source_id_sources_organization_id_id_fk" FOREIGN KEY ("organization_id","source_id") REFERENCES "public"."sources"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_organization_id_stage_id_round_id_rounds_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","round_id") REFERENCES "public"."rounds"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_organization_id_stage_id_group_id_groups_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","group_id") REFERENCES "public"."groups"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_organization_id_stage_id_home_participant_id_stage_entries_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","home_participant_id") REFERENCES "public"."stage_entries"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_organization_id_stage_id_away_participant_id_stage_entries_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","away_participant_id") REFERENCES "public"."stage_entries"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_organization_id_pitch_id_pitches_organization_id_id_fk" FOREIGN KEY ("organization_id","pitch_id") REFERENCES "public"."pitches"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_organization_id_result_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","result_evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pitches" ADD CONSTRAINT "pitches_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pitches" ADD CONSTRAINT "pitches_organization_id_facility_id_facilities_organization_id_id_fk" FOREIGN KEY ("organization_id","facility_id") REFERENCES "public"."facilities"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_adjustments" ADD CONSTRAINT "point_adjustments_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_adjustments" ADD CONSTRAINT "point_adjustments_organization_id_stage_id_participant_id_stage_entries_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","participant_id") REFERENCES "public"."stage_entries"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_adjustments" ADD CONSTRAINT "point_adjustments_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ranking_snapshots" ADD CONSTRAINT "ranking_snapshots_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ranking_snapshots" ADD CONSTRAINT "ranking_snapshots_organization_id_stage_id_stages_organization_id_id_fk" FOREIGN KEY ("organization_id","stage_id") REFERENCES "public"."stages"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ranking_snapshots" ADD CONSTRAINT "ranking_snapshots_organization_id_stage_id_group_id_groups_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","group_id") REFERENCES "public"."groups"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ranking_snapshots" ADD CONSTRAINT "ranking_snapshots_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_organization_id_stage_id_stages_organization_id_id_fk" FOREIGN KEY ("organization_id","stage_id") REFERENCES "public"."stages"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scorer_rows" ADD CONSTRAINT "scorer_rows_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scorer_rows" ADD CONSTRAINT "scorer_rows_organization_id_stage_id_snapshot_id_ranking_snapshots_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","snapshot_id") REFERENCES "public"."ranking_snapshots"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scorer_rows" ADD CONSTRAINT "scorer_rows_organization_id_stage_id_participant_id_stage_entries_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","participant_id") REFERENCES "public"."stage_entries"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scorer_rows" ADD CONSTRAINT "scorer_rows_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stage_entries" ADD CONSTRAINT "stage_entries_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stage_entries" ADD CONSTRAINT "stage_entries_organization_id_competition_id_stage_id_stages_organization_id_competition_id_id_fk" FOREIGN KEY ("organization_id","competition_id","stage_id") REFERENCES "public"."stages"("organization_id","competition_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stage_entries" ADD CONSTRAINT "stage_entries_organization_id_competition_id_entry_id_entries_organization_id_competition_id_id_fk" FOREIGN KEY ("organization_id","competition_id","entry_id") REFERENCES "public"."entries"("organization_id","competition_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stage_entries" ADD CONSTRAINT "stage_entries_organization_id_stage_id_group_id_groups_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","group_id") REFERENCES "public"."groups"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stages" ADD CONSTRAINT "stages_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stages" ADD CONSTRAINT "stages_organization_id_competition_id_competitions_organization_id_id_fk" FOREIGN KEY ("organization_id","competition_id") REFERENCES "public"."competitions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stages" ADD CONSTRAINT "stages_organization_id_competition_id_division_id_divisions_organization_id_competition_id_id_fk" FOREIGN KEY ("organization_id","competition_id","division_id") REFERENCES "public"."divisions"("organization_id","competition_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "standing_rows" ADD CONSTRAINT "standing_rows_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "standing_rows" ADD CONSTRAINT "standing_rows_organization_id_stage_id_snapshot_id_ranking_snapshots_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","snapshot_id") REFERENCES "public"."ranking_snapshots"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "standing_rows" ADD CONSTRAINT "standing_rows_organization_id_stage_id_participant_id_stage_entries_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","participant_id") REFERENCES "public"."stage_entries"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "standing_rows" ADD CONSTRAINT "standing_rows_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "competitions_organization_id_season_id_index" ON "competitions" USING btree ("organization_id","season_id");--> statement-breakpoint
CREATE INDEX "entries_organization_id_team_id_index" ON "entries" USING btree ("organization_id","team_id");--> statement-breakpoint
CREATE INDEX "import_runs_organization_id_source_id_observed_at_index" ON "import_runs" USING btree ("organization_id","source_id","observed_at");--> statement-breakpoint
CREATE INDEX "matches_organization_id_stage_id_group_id_round_id_index" ON "matches" USING btree ("organization_id","stage_id","group_id","round_id");--> statement-breakpoint
CREATE INDEX "matches_organization_id_scheduled_date_index" ON "matches" USING btree ("organization_id","scheduled_date");--> statement-breakpoint
CREATE INDEX "point_adjustments_organization_id_stage_id_participant_id_index" ON "point_adjustments" USING btree ("organization_id","stage_id","participant_id");--> statement-breakpoint
CREATE INDEX "ranking_snapshots_organization_id_stage_id_kind_index" ON "ranking_snapshots" USING btree ("organization_id","stage_id","kind");--> statement-breakpoint
CREATE INDEX "scorer_rows_snapshot_id_index" ON "scorer_rows" USING btree ("snapshot_id");--> statement-breakpoint
CREATE INDEX "stage_entries_organization_id_stage_id_group_id_index" ON "stage_entries" USING btree ("organization_id","stage_id","group_id");--> statement-breakpoint
CREATE INDEX "stages_organization_id_competition_id_index" ON "stages" USING btree ("organization_id","competition_id");