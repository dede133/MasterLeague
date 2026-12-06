ALTER TABLE "rounds" ADD CONSTRAINT "rounds_organization_id_id_unique" UNIQUE("organization_id","id");--> statement-breakpoint
CREATE TABLE "bulletins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"season_id" uuid,
	"competition_id" uuid,
	"published_at" timestamp with time zone,
	"evidence_id" uuid NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"body" text NOT NULL,
	"document_id" uuid,
	"href" text,
	CONSTRAINT "bulletins_organization_id_id_unique" UNIQUE("organization_id","id")
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"season_id" uuid,
	"competition_id" uuid,
	"published_at" timestamp with time zone,
	"evidence_id" uuid NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"description" text,
	"version" text,
	"href" text NOT NULL,
	CONSTRAINT "documents_organization_id_id_unique" UNIQUE("organization_id","id")
);
--> statement-breakpoint
CREATE TABLE "organization_info" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"description" text,
	"contact" text,
	"email" text,
	"phone" text,
	"address" text,
	"website" text,
	"hours" text,
	"links" jsonb,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "organization_info_organization_id_unique" UNIQUE("organization_id")
);
--> statement-breakpoint
CREATE TABLE "recognitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"season_id" uuid,
	"competition_id" uuid,
	"published_at" timestamp with time zone,
	"evidence_id" uuid NOT NULL,
	"ranking_name" text NOT NULL,
	"player_name" text NOT NULL,
	"team_id" uuid,
	"rank" integer,
	"value" text,
	"unit" text,
	CONSTRAINT "recognitions_organization_id_id_unique" UNIQUE("organization_id","id"),
	CONSTRAINT "recognition_rank" CHECK ("recognitions"."rank" IS NULL OR "recognitions"."rank" > 0)
);
--> statement-breakpoint
CREATE TABLE "sanctions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"season_id" uuid,
	"competition_id" uuid,
	"published_at" timestamp with time zone,
	"evidence_id" uuid NOT NULL,
	"round_id" uuid,
	"team_id" uuid,
	"player_name" text,
	"kind" text NOT NULL,
	"description" text NOT NULL,
	"status" text,
	"document_id" uuid,
	CONSTRAINT "sanctions_organization_id_id_unique" UNIQUE("organization_id","id")
);
--> statement-breakpoint
CREATE TABLE "ties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"round_id" uuid NOT NULL,
	"label" text NOT NULL,
	"sort_order" integer NOT NULL,
	"expected_matches" integer NOT NULL,
	"winner_participant_id" uuid,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "ties_organization_id_stage_id_round_id_id_unique" UNIQUE("organization_id","stage_id","round_id","id"),
	CONSTRAINT "tie_positive_counts" CHECK ("ties"."sort_order" > 0 AND "ties"."expected_matches" > 0)
);
--> statement-breakpoint
ALTER TABLE "external_identities" DROP CONSTRAINT "identity_entity_type";--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "tie_id" uuid;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "leg" integer;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "home_penalties" integer;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "away_penalties" integer;--> statement-breakpoint
ALTER TABLE "stages" ADD COLUMN "qualification" text;--> statement-breakpoint
ALTER TABLE "bulletins" ADD CONSTRAINT "bulletins_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bulletins" ADD CONSTRAINT "bulletins_organization_id_season_id_seasons_organization_id_id_fk" FOREIGN KEY ("organization_id","season_id") REFERENCES "public"."seasons"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bulletins" ADD CONSTRAINT "bulletins_organization_id_competition_id_competitions_organization_id_id_fk" FOREIGN KEY ("organization_id","competition_id") REFERENCES "public"."competitions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bulletins" ADD CONSTRAINT "bulletins_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bulletins" ADD CONSTRAINT "bulletins_organization_id_document_id_documents_organization_id_id_fk" FOREIGN KEY ("organization_id","document_id") REFERENCES "public"."documents"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organization_id_season_id_seasons_organization_id_id_fk" FOREIGN KEY ("organization_id","season_id") REFERENCES "public"."seasons"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organization_id_competition_id_competitions_organization_id_id_fk" FOREIGN KEY ("organization_id","competition_id") REFERENCES "public"."competitions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_info" ADD CONSTRAINT "organization_info_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_info" ADD CONSTRAINT "organization_info_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_organization_id_season_id_seasons_organization_id_id_fk" FOREIGN KEY ("organization_id","season_id") REFERENCES "public"."seasons"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_organization_id_competition_id_competitions_organization_id_id_fk" FOREIGN KEY ("organization_id","competition_id") REFERENCES "public"."competitions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_organization_id_team_id_teams_organization_id_id_fk" FOREIGN KEY ("organization_id","team_id") REFERENCES "public"."teams"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_organization_id_season_id_seasons_organization_id_id_fk" FOREIGN KEY ("organization_id","season_id") REFERENCES "public"."seasons"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_organization_id_competition_id_competitions_organization_id_id_fk" FOREIGN KEY ("organization_id","competition_id") REFERENCES "public"."competitions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_organization_id_round_id_rounds_organization_id_id_fk" FOREIGN KEY ("organization_id","round_id") REFERENCES "public"."rounds"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_organization_id_team_id_teams_organization_id_id_fk" FOREIGN KEY ("organization_id","team_id") REFERENCES "public"."teams"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_organization_id_document_id_documents_organization_id_id_fk" FOREIGN KEY ("organization_id","document_id") REFERENCES "public"."documents"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ties" ADD CONSTRAINT "ties_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ties" ADD CONSTRAINT "ties_organization_id_stage_id_round_id_rounds_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","round_id") REFERENCES "public"."rounds"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ties" ADD CONSTRAINT "ties_organization_id_stage_id_winner_participant_id_stage_entries_organization_id_stage_id_id_fk" FOREIGN KEY ("organization_id","stage_id","winner_participant_id") REFERENCES "public"."stage_entries"("organization_id","stage_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ties" ADD CONSTRAINT "ties_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_organization_id_stage_id_round_id_tie_id_ties_organization_id_stage_id_round_id_id_fk" FOREIGN KEY ("organization_id","stage_id","round_id","tie_id") REFERENCES "public"."ties"("organization_id","stage_id","round_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_tie_id_leg_unique" UNIQUE("tie_id","leg");--> statement-breakpoint
ALTER TABLE "external_identities" ADD CONSTRAINT "identity_entity_type" CHECK ("external_identities"."entity_type" IN ('season','competition','division','stage','group','team','facility','pitch','entry','participant','round','match','bye','adjustment','ranking','standing','scorer','tie','document','bulletin','sanction','recognition','organizationInfo'));--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "match_leg" CHECK (("matches"."tie_id" IS NULL AND "matches"."leg" IS NULL) OR ("matches"."tie_id" IS NOT NULL AND "matches"."leg" IS NOT NULL AND "matches"."leg" > 0));--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "match_penalties" CHECK (("matches"."home_penalties" IS NULL AND "matches"."away_penalties" IS NULL) OR ("matches"."status" = 'finished' AND "matches"."home_penalties" IS NOT NULL AND "matches"."away_penalties" IS NOT NULL AND "matches"."home_penalties" >= 0 AND "matches"."away_penalties" >= 0 AND "matches"."home_penalties" <> "matches"."away_penalties"));
--> statement-breakpoint
-- Deferred because a published qualifier and its legs are imported in one transaction.
CREATE FUNCTION check_b06_scope() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE org uuid := NEW.organization_id;
BEGIN
  IF EXISTS (
    SELECT 1 FROM ties t JOIN stages s ON s.id=t.stage_id
    WHERE t.organization_id=org AND (s.kind <> 'knockout' OR
      (SELECT count(*) FROM matches m WHERE m.tie_id=t.id) > t.expected_matches OR
      EXISTS (SELECT 1 FROM matches m WHERE m.tie_id=t.id AND m.leg > t.expected_matches) OR
      (SELECT count(DISTINCT p) FROM matches m CROSS JOIN LATERAL unnest(ARRAY[m.home_participant_id,m.away_participant_id]) p WHERE m.tie_id=t.id) > 2 OR
      (t.winner_participant_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM matches m WHERE m.tie_id=t.id AND t.winner_participant_id IN (m.home_participant_id,m.away_participant_id))))
  ) THEN RAISE EXCEPTION 'Invalid knockout tie or published qualifier' USING ERRCODE='23514'; END IF;
  IF EXISTS (SELECT 1 FROM matches m JOIN stages s ON s.id=m.stage_id WHERE m.organization_id=org AND m.home_penalties IS NOT NULL AND s.kind <> 'knockout') THEN
    RAISE EXCEPTION 'Penalties require knockout phase' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END; $$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER ties_b06_scope AFTER INSERT OR UPDATE ON ties DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_b06_scope();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER matches_b06_scope AFTER INSERT OR UPDATE ON matches DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_b06_scope();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER stages_b06_scope AFTER UPDATE ON stages DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_b06_scope();
--> statement-breakpoint
CREATE FUNCTION check_publication_scope() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE item record; doc documents%ROWTYPE; comp_season uuid; round_comp uuid;
BEGIN
  FOR item IN
    SELECT season_id, competition_id, NULL::uuid AS document_id, NULL::uuid AS round_id FROM documents WHERE organization_id=NEW.organization_id
    UNION ALL SELECT season_id, competition_id, document_id, NULL::uuid FROM bulletins WHERE organization_id=NEW.organization_id
    UNION ALL SELECT season_id, competition_id, document_id, round_id FROM sanctions WHERE organization_id=NEW.organization_id
    UNION ALL SELECT season_id, competition_id, NULL::uuid, NULL::uuid FROM recognitions WHERE organization_id=NEW.organization_id
  LOOP
    SELECT season_id INTO comp_season FROM competitions WHERE id=item.competition_id;
    IF item.season_id IS NOT NULL AND comp_season IS NOT NULL AND item.season_id <> comp_season THEN
      RAISE EXCEPTION 'Publication season mismatch' USING ERRCODE='23514';
    END IF;
    IF item.document_id IS NOT NULL THEN
      SELECT * INTO doc FROM documents WHERE id=item.document_id;
      IF (doc.competition_id IS NOT NULL AND doc.competition_id IS DISTINCT FROM item.competition_id) OR
         (doc.season_id IS NOT NULL AND doc.season_id IS DISTINCT FROM coalesce(item.season_id,comp_season)) THEN
        RAISE EXCEPTION 'Associated document outside publication scope' USING ERRCODE='23514';
      END IF;
    END IF;
    IF item.round_id IS NOT NULL THEN
      SELECT s.competition_id INTO round_comp FROM rounds r JOIN stages s ON r.stage_id=s.id WHERE r.id=item.round_id;
      IF round_comp IS DISTINCT FROM item.competition_id THEN RAISE EXCEPTION 'Sanction round mismatch' USING ERRCODE='23514'; END IF;
    END IF;
  END LOOP;
  RETURN NEW;
END; $$;

--> statement-breakpoint
CREATE CONSTRAINT TRIGGER documents_publication_scope AFTER INSERT OR UPDATE ON documents DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_publication_scope();

--> statement-breakpoint
CREATE CONSTRAINT TRIGGER bulletins_publication_scope AFTER INSERT OR UPDATE ON bulletins DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_publication_scope();

--> statement-breakpoint
CREATE CONSTRAINT TRIGGER sanctions_publication_scope AFTER INSERT OR UPDATE ON sanctions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_publication_scope();

--> statement-breakpoint
CREATE CONSTRAINT TRIGGER recognitions_publication_scope AFTER INSERT OR UPDATE ON recognitions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_publication_scope();

--> statement-breakpoint
CREATE CONSTRAINT TRIGGER competitions_publication_scope AFTER INSERT OR UPDATE ON competitions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_publication_scope();

--> statement-breakpoint
CREATE CONSTRAINT TRIGGER stages_publication_scope AFTER INSERT OR UPDATE ON stages DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_publication_scope();

--> statement-breakpoint
CREATE CONSTRAINT TRIGGER rounds_publication_scope AFTER INSERT OR UPDATE ON rounds DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_publication_scope();
