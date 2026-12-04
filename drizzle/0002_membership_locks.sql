-- Protect group edits against concurrent fixture/ranking writes.
CREATE OR REPLACE FUNCTION check_round_membership() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM id FROM rounds WHERE id = NEW.round_id FOR UPDATE;
  IF TG_TABLE_NAME = 'matches' THEN
    PERFORM id FROM stage_entries WHERE id IN (NEW.home_participant_id, NEW.away_participant_id) ORDER BY id FOR SHARE;
    IF EXISTS (SELECT 1 FROM stage_entries p WHERE p.id IN (NEW.home_participant_id, NEW.away_participant_id) AND p.group_id IS DISTINCT FROM NEW.group_id) THEN
      RAISE EXCEPTION 'Match participant group mismatch' USING ERRCODE = '23503';
    END IF;
    IF NEW.status <> 'cancelled' AND EXISTS (SELECT 1 FROM byes b WHERE b.round_id = NEW.round_id AND b.participant_id IN (NEW.home_participant_id, NEW.away_participant_id)) THEN
      RAISE EXCEPTION 'Match conflicts with explicit bye' USING ERRCODE = '23514';
    END IF;
  ELSE
    PERFORM id FROM stage_entries WHERE id = NEW.participant_id FOR SHARE;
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
CREATE OR REPLACE FUNCTION check_ranking_membership() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE header ranking_snapshots%ROWTYPE;
BEGIN
  SELECT * INTO header FROM ranking_snapshots WHERE id = NEW.snapshot_id FOR UPDATE;
  PERFORM id FROM stage_entries WHERE id = NEW.participant_id FOR SHARE;
  IF header.kind::text <> (CASE WHEN TG_TABLE_NAME = 'standing_rows' THEN 'standings' ELSE 'scorers' END) THEN
    RAISE EXCEPTION 'Ranking row kind mismatch' USING ERRCODE = '23514';
  END IF;
  IF NEW.participant_id IS NOT NULL AND EXISTS (SELECT 1 FROM stage_entries p WHERE p.id = NEW.participant_id AND p.group_id IS DISTINCT FROM header.group_id) THEN
    RAISE EXCEPTION 'Ranking participant group mismatch' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END; $$;
