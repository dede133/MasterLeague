CREATE TABLE "external_identities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"source_id" uuid NOT NULL,
	"entity_type" text NOT NULL,
	"competition_id" uuid,
	"external_id" text NOT NULL,
	"target_id" uuid NOT NULL,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "external_identity_key_unique" UNIQUE NULLS NOT DISTINCT("organization_id","source_id","entity_type","competition_id","external_id"),
	CONSTRAINT "identity_entity_type" CHECK ("external_identities"."entity_type" IN ('season','competition','division','stage','group','team','facility','pitch','entry','participant','round','match','bye','adjustment','ranking','standing','scorer'))
);
--> statement-breakpoint
CREATE TABLE "team_aliases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"source_id" uuid NOT NULL,
	"competition_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "alias_binding_unique" UNIQUE("organization_id","source_id","competition_id","normalized_name","team_id")
);
--> statement-breakpoint
ALTER TABLE "import_runs" ADD COLUMN "applied_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "import_runs" ADD COLUMN "report" jsonb;--> statement-breakpoint
ALTER TABLE "sources" ADD COLUMN "source_key" text;--> statement-breakpoint
ALTER TABLE "external_identities" ADD CONSTRAINT "external_identities_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "external_identities" ADD CONSTRAINT "external_identities_organization_id_source_id_sources_organization_id_id_fk" FOREIGN KEY ("organization_id","source_id") REFERENCES "public"."sources"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "external_identities" ADD CONSTRAINT "external_identities_organization_id_competition_id_competitions_organization_id_id_fk" FOREIGN KEY ("organization_id","competition_id") REFERENCES "public"."competitions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "external_identities" ADD CONSTRAINT "external_identities_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_aliases" ADD CONSTRAINT "team_aliases_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_aliases" ADD CONSTRAINT "team_aliases_organization_id_source_id_sources_organization_id_id_fk" FOREIGN KEY ("organization_id","source_id") REFERENCES "public"."sources"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_aliases" ADD CONSTRAINT "team_aliases_organization_id_competition_id_competitions_organization_id_id_fk" FOREIGN KEY ("organization_id","competition_id") REFERENCES "public"."competitions"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_aliases" ADD CONSTRAINT "team_aliases_organization_id_team_id_teams_organization_id_id_fk" FOREIGN KEY ("organization_id","team_id") REFERENCES "public"."teams"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_aliases" ADD CONSTRAINT "team_aliases_organization_id_evidence_id_evidence_organization_id_id_fk" FOREIGN KEY ("organization_id","evidence_id") REFERENCES "public"."evidence"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "external_identity_target_idx" ON "external_identities" USING btree ("organization_id","target_id");--> statement-breakpoint
CREATE INDEX "alias_lookup_idx" ON "team_aliases" USING btree ("organization_id","source_id","competition_id","normalized_name");--> statement-breakpoint
ALTER TABLE "sources" ADD CONSTRAINT "sources_organization_id_source_key_unique" UNIQUE("organization_id","source_key");