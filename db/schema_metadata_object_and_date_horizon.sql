-- events.metadata must be a JSON object; event_date must be plausible.
--
-- 1. metadata
--    27 scout-created events (Aug 24 – Sep 19 2026) had metadata set to a bare
--    JSON string: another event's flyer URL at the same venue. Everything that
--    reads metadata.vibe_score / .price / .image_source got nothing, and the
--    merge idiom used by every writer (`{...row.metadata}` in TS) turns a
--    string into { "0": "h", "1": "t", ... } on the next write.
--
--    The writer isn't in git. In that window the scout ran from a copy in
--    ~/.frequentflyer-scout (deploy_scout.sh / launchd), not from the repo;
--    every writer in the repo's history merges into an object. The scout now
--    runs from a checkout in GitHub Actions. This constraint holds whatever
--    the writer, including scripts run by hand.
--
-- 2. event_date
--    An agent submission dated 2099-07-12 reached the table because the only
--    check was "not in the past". Anything more than 18 months out is a
--    misread year. A trigger rather than a CHECK: a CHECK may not depend on
--    current_date (it would be re-evaluated against a different "today" on
--    restore), and the existing rejected 2099 row must not block the migration.
--    Only inserts and changes to event_date are checked, so old rows and
--    unrelated updates are untouched. Same horizon as src/lib/eventDates.ts and
--    is_plausible_event_date() in services/annex_scout/master_scout.py.
--
-- Run after the 27 rows are repaired (the VALIDATE step fails otherwise).
-- Safe to re-run.

-- ── 1. metadata is an object ────────────────────────────────────────────────
-- Find offenders first; must return 0 rows before VALIDATE.
--   SELECT id, event_name, metadata FROM events
--   WHERE metadata IS NOT NULL AND jsonb_typeof(metadata) <> 'object';

ALTER TABLE events ALTER COLUMN metadata SET DEFAULT '{}'::jsonb;

ALTER TABLE events DROP CONSTRAINT IF EXISTS events_metadata_is_object;
ALTER TABLE events
    ADD CONSTRAINT events_metadata_is_object
    CHECK (metadata IS NULL OR jsonb_typeof(metadata) = 'object')
    NOT VALID;
ALTER TABLE events VALIDATE CONSTRAINT events_metadata_is_object;

COMMENT ON CONSTRAINT events_metadata_is_object ON events IS
    'Writers merge into metadata; a string or array here silently drops every key readers expect.';

-- ── 2. event_date within 18 months ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION events_check_date_horizon() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.event_date IS NOT NULL
       AND NEW.event_date > (current_date + interval '18 months')::date THEN
        RAISE EXCEPTION 'event_date % is more than 18 months out (latest %)',
            NEW.event_date, (current_date + interval '18 months')::date
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS events_event_date_horizon ON events;
CREATE TRIGGER events_event_date_horizon
    BEFORE INSERT OR UPDATE OF event_date ON events
    FOR EACH ROW EXECUTE FUNCTION events_check_date_horizon();
