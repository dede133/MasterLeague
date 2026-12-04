-- Cross-row rules that CHECK/FK constraints cannot express.
-- Serialize match/bye writes for a round; scopes remain protected by composite FKs.
CREATE FUNCTION check_round_membership() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM id FROM rounds WHERE id = NEW.round_id FOR UPDATE;
  IF TG_TABLE_NAME = 'matches' THEN
    IF EXISTS (SELECT 1 FROM stage_entries p WHERE p.id IN (NEW.home_participant_id, NEW.away_participant_id) AND p.group_id IS DISTINCT FROM NEW.group_id) THEN
      RAISE EXCEPTION 'Match participant group mismatch' USING ERRCODE = '23503';
    END IF;
    IF NEW.status <> 'cancelled' AND EXISTS (SELECT 1 FROM byes b WHERE b.round_id = NEW.round_id AND b.participant_id IN (NEW.home_participant_id, NEW.away_participant_id)) THEN
      RAISE EXCEPTION 'Match conflicts with explicit bye' USING ERRCODE = '23514';
    END IF;
  ELSE
    IF EXISTS (SELECT 1 FROM stage_entries p WHERE p.id = NEW.participant_id AND p.group_id IS DISTINCT FROM NEW.group_id) THEN
      RAISE EXCEPTION 'Bye participant group mismatch' USING ERRCODE = '23503';
    END IF;
    IF EXISTS (SELECT 1 FROM matches m WHERE m.round_id = NEW.round_id AND m.status <> 'cancelled' AND NEW.participant_id IN (m.home_participant_id, m.away_participant_id)) THEN
      RAISE EXCEPTION 'Bye conflicts with match' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END; $$;
--> statement-breakpoint
CREATE TRIGGER matches_membership BEFORE INSERT OR UPDATE ON matches FOR EACH ROW EXECUTE FUNCTION check_round_membership();
--> statement-breakpoint
CREATE TRIGGER byes_membership BEFORE INSERT OR UPDATE ON byes FOR EACH ROW EXECUTE FUNCTION check_round_membership();
--> statement-breakpoint
CREATE FUNCTION check_ranking_membership() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE header ranking_snapshots%ROWTYPE;
BEGIN
  SELECT * INTO header FROM ranking_snapshots WHERE id = NEW.snapshot_id FOR UPDATE;
  IF header.kind::text <> (CASE WHEN TG_TABLE_NAME = 'standing_rows' THEN 'standings' ELSE 'scorers' END) THEN
    RAISE EXCEPTION 'Ranking row kind mismatch' USING ERRCODE = '23514';
  END IF;
  IF NEW.participant_id IS NOT NULL AND EXISTS (SELECT 1 FROM stage_entries p WHERE p.id = NEW.participant_id AND p.group_id IS DISTINCT FROM header.group_id) THEN
    RAISE EXCEPTION 'Ranking participant group mismatch' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END; $$;
--> statement-breakpoint
CREATE TRIGGER standing_rows_membership BEFORE INSERT OR UPDATE ON standing_rows FOR EACH ROW EXECUTE FUNCTION check_ranking_membership();
--> statement-breakpoint
CREATE TRIGGER scorer_rows_membership BEFORE INSERT OR UPDATE ON scorer_rows FOR EACH ROW EXECUTE FUNCTION check_ranking_membership();
--> statement-breakpoint
CREATE FUNCTION protect_used_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'stage_entries' THEN
    IF NEW.group_id IS DISTINCT FROM OLD.group_id AND (
      EXISTS (SELECT 1 FROM matches WHERE OLD.id IN (home_participant_id, away_participant_id)) OR
      EXISTS (SELECT 1 FROM byes WHERE participant_id = OLD.id) OR
      EXISTS (SELECT 1 FROM standing_rows WHERE participant_id = OLD.id) OR
      EXISTS (SELECT 1 FROM scorer_rows WHERE participant_id = OLD.id)
    ) THEN RAISE EXCEPTION 'Cannot move a referenced stage participant to another group' USING ERRCODE = '23514'; END IF;
  ELSE
    IF (NEW.group_id IS DISTINCT FROM OLD.group_id OR NEW.kind IS DISTINCT FROM OLD.kind) AND (
      EXISTS (SELECT 1 FROM standing_rows WHERE snapshot_id = OLD.id) OR
      EXISTS (SELECT 1 FROM scorer_rows WHERE snapshot_id = OLD.id)
    ) THEN RAISE EXCEPTION 'Cannot change populated ranking scope/kind' USING ERRCODE = '23514'; END IF;
  END IF;
  RETURN NEW;
END; $$;
--> statement-breakpoint
CREATE TRIGGER stage_entries_scope_update BEFORE UPDATE ON stage_entries FOR EACH ROW EXECUTE FUNCTION protect_used_scope();
--> statement-breakpoint
CREATE TRIGGER ranking_snapshots_scope_update BEFORE UPDATE ON ranking_snapshots FOR EACH ROW EXECUTE FUNCTION protect_used_scope();
