-- Newsletter signups.
--
-- Collected by the "get the weekly" popup (NewsletterPrompt.tsx) through
-- POST /api/subscribe. Nothing sends email yet: this is a list to export into
-- whatever mail tool gets picked later. When that happens, the mail tool owns
-- unsubscribes for anything it sends; the token here exists so an unsubscribe
-- link works even before then (/unsubscribe/<token>), and so the two lists can
-- be reconciled (anyone with unsubscribed_at set must not be imported).
--
-- Personal data. RLS on with no policies, same as every other table: the site
-- talks to Supabase only from the server with the service key, so anon gets
-- nothing. /admin is the only intended reader.
--
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS newsletter_signups (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Stored lowercased by the API, so the unique index catches
    -- Me@x.com and me@x.com as the same person.
    email             text NOT NULL,
    created_at        timestamptz NOT NULL DEFAULT now(),
    -- Which surface asked: 'popup' today, room for 'footer' / 'create' later.
    source            text NOT NULL DEFAULT 'popup',
    -- The page they were on when they signed up, e.g. '/guides/thai-town'.
    page              text,
    -- Where the visit came from: utm_source if present, else the referrer's
    -- hostname (e.g. 'instagram'). Answers "did the IG posts build the list".
    referrer          text,
    -- The exact sentence they agreed to, so consent is provable later even if
    -- the popup copy changes.
    consent_text      text,
    unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
    unsubscribed_at   timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS newsletter_signups_email_key
    ON newsletter_signups (email);
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_signups_token_key
    ON newsletter_signups (unsubscribe_token);

ALTER TABLE newsletter_signups ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE newsletter_signups IS
    'Email list from the site popup. Admin-only; never exposed by the public API. Skip rows with unsubscribed_at when exporting.';

-- Who is on the list right now.
SELECT count(*) FILTER (WHERE unsubscribed_at IS NULL) AS active,
       count(*)                                         AS all_time
FROM newsletter_signups;
