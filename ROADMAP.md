# Roadmap

Written 2026-08-01, after an assessment against two goals:

1. **An MVP worth linking from Instagram** — accurate, automatically scraped
   data, curatable through the week, good on desktop and mobile, on a real
   domain with SEO.
2. **I can plan my own weekend from it.** If it doesn't work for me, it doesn't
   work for anyone.

**Where we landed:** goal 2 fails outright — 1 of 27 events this weekend had a
start time. Goal 1 is close; the design and data-integrity foundations are
solid, but "automatic" isn't true yet and the domain isn't cut over.

Items are ordered. Anything marked **[you]** needs an account or a password I
don't have.

---

## P0 — Blocks goal 2

### 1. Extract start and end times in the scout

**The single highest-leverage fix.** Only 7% of scraped events have a start
time, because the Gemini prompt never asks for one. Its JSON schema is:

```
event_name, date, talent_name, talent_ig, category,
vibe_score, vibe_justification, description, price, event_url
```

- **Where:** `services/annex_scout/master_scout.py`, the prompt at ~line 775
  and the row insert that follows.
- **Do:** add `start_time` and `end_time` as `"HH:MM"` 24-hour fields. Apply
  the same rule as `price` — copy only what the text states, return `""`
  rather than guessing. A door time and a show time are different; prefer the
  show time and note the door in the description.
- **Validate:** reject anything that isn't `HH:MM`, and treat `00:00`–`04:00`
  as belonging to the same night, not the small hours of the previous day.
- **Verify:** re-scrape one venue, then check a weekend's coverage climbs from
  ~4% toward the 80%+ that venue pages actually publish.

### 2. Turn the scheduled scout on **[you]**

The workflow exists at `.github/workflows/scout.yml` and runs daily at 17:00
UTC, but no secrets are set, so nothing has run unattended since 2026-07-23.

Add under **Settings → Secrets and variables → Actions**:
`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `GEMINI_API_KEY`.

A preflight step fails in seconds if any are missing. Trigger a manual run from
the Actions tab to confirm before trusting the schedule.

> The repo is public and the service key bypasses row-level security. Standard
> practice, but rotate the key in Supabase once this works — the current one
> has lived in a laptop `.env` for a while.

### 3. Backfill times on existing events

Once (1) ships, re-scrape with `FF_FORCE_RESCRAPE=1` so the ~200 existing rows
pick up times. The page-hash check would otherwise skip every unchanged venue.

---

## P1 — Blocks goal 1

### 4. Domain cutover **[you]** + push the SEO work

These are coupled and neither means much alone. The SEO foundation is committed
(`351d0ef`) but unpushed, and it advertises `frequentflyerla.com`, which doesn't
resolve yet.

- Point the domain at Vercel in GoDaddy; add it in the Vercel project.
- If the cutover slips, set `NEXT_PUBLIC_SITE_URL=https://frequent-flyer.vercel.app`
  in Vercel as a stopgap so the sitemap stops advertising a dead host.
- Then submit `/sitemap.xml` in Google Search Console, which is also where the
  `Event` structured data gets validated.
- Consider `letter.` as a subdomain for beehiiv.

### 5. Recover flyers where a real one exists

42 of 210 upcoming events (20%) have no flyer; 31 of those reach the branded
typographic card. It's concentrated, and only part of it is fixable:

| Source | Count | Action |
|---|---|---|
| Eventbrite | 14 | Fetch `og:image` from the event page — easy, and includes every Village Well row |
| Regent + Elysian | 10 | Both publish event art; the scout isn't catching it. Likely a real extraction bug for those page shapes |
| Instagram (Cafe Tondo) | 15 | **Leave.** Instagram blocks scraping; the branded card is the honest answer permanently |

Recovering the first two takes the gap from 20% to ~9%. Reuse the
content-hash upload from `scripts/upload-flyers.mjs` so one image shared by
several events stays one object.

**Do not hide flyerless events.** It would drop a fifth of the inventory,
including headline shows, and comprehensiveness is the promise.

### 6. Stop publishing junk titles

One upcoming event has a completely empty title; 21 have titles that say
nothing — "Music Performance" ×4, "DJ's" ×4, "Live Music Showcase", "Chess".

- Reject empty titles at scrape time outright.
- For generic ones, prefer the talent name when the scraper has it
  ("Johnny Dynamite" beats "Live Music"), otherwise fall back to
  `"<Vibe> at <Venue>"` so the card at least locates itself.
- Clean the existing 22 in one pass.

### 6b. Take per-item images from the venue's event block

The image logic looks for `og:image` and stops. That's the *site-wide* image, so
it's often wrong at the item level: generallees.com returns one dancefloor crowd
shot for both its rooms — the wrong picture for Mahjong Monday, and identical
across two venues.

The right images were already on the page, inside the Events block, three DOM
hops from each title. Walking up from an event's title to the nearest ancestor
containing an `<img>` found all seven for General Lee's and The Bamboo Room,
each one correct and distinct.

- **Do:** in `extract_best_image` (used by `master_scout.py` and
  `fetch_venue_images.py`), try per-item images near the matched event title
  first; fall back to `og:image` only for the venue-level photo.
- **Guard:** if the candidate equals the page's `og:image`, treat it as a
  site-wide default rather than event art — that's the signal the block had no
  image of its own.
- Content-address uploads (`sha1`) as the flyer path already does, so a night
  that reuses artwork stays one object rather than becoming a duplicate.

Store per-night images on `recurring_events.metadata.image_url` — no migration
needed, and `getRecurringEvents` already prefers it over the venue photo.

### 6c. Fix the flaky venue-image fetcher

`fetch_venue_images.py` fails on 25–26 of 30 venues with truncated
`Page.goto: Navigation to "https://` errors, and **which** venues fail changes
between runs — General Lee's and The Bamboo Room succeeded on a dry run then
failed on apply; Gold-Diggers did the reverse. These are live sites, so it's
transient redirect/navigation handling, not broken venues.

Likely a `goto` interrupted by a client-side redirect. Try `wait_until=
"domcontentloaded"` with a retry, rather than the default. Fixing it plausibly
unlocks most of the remaining 26 and closes much of the image gap in item 5.
Venue photo coverage is currently 35/68.

### 7. Mark FF Picks every week **[you]**

Zero picks this weekend; two in the entire database. If taste is the
differentiator, it isn't visible. The toggle is in `/admin`, and the front page
already has a `★ FF PICKS` filter waiting for them.

---

## P2 — Product direction: "be a local somewhere"

The strongest thread from the Google Trends data: people are searching for
*recurring, participatory, non-dating* ways to meet people. The app's
`recurring_events` data is the right shape for that, and it's underused.

### 8. Venue pages — `/venue/[slug]`

The missing page. A venue's standing nights plus its upcoming one-offs, so
Village Well reads as "Open Mic every second Friday, Board Game Night every
third" rather than as scattered listings.

This is simultaneously the product expression of becoming a regular *and* the
page that ranks for "village well culver city events". Feed it from the
existing venue + events + recurring_events joins.

### 9. Analytics — and the case it makes to venues

Goal: be able to tell Village Well or The Elysian how much traffic Frequent
Flyer sent them.

**The persuasive metric is outbound clicks, not pageviews.** A venue can't
verify your dashboard, and won't be impressed by impressions. Two halves:

- **Tag outbound links.** Append
  `?utm_source=frequentflyer&utm_medium=referral` to every "Event page &
  tickets" link. The venue then sees *frequentflyer* in **their own** analytics.
  Third-party-verifiable beats a screenshot of yours, and it costs one helper
  function.
- **Log the click yourself.** A `link_clicks` table in Supabase —
  `event_id`, `venue_id`, `clicked_at`, coarse referrer. You own the data and
  it joins straight to venues, so "we sent Zebulon 340 clicks in August" is one
  query. Fire it from the existing outbound link handler.

For traffic *shape* (how many visitors, roughly where from), add Vercel Web
Analytics or Plausible — a script tag, no cookie banner needed for the
privacy-preserving ones.

**Constraints worth honouring:** log no personal data, keep geo at
city-level, and add a short privacy note before shipping any of it. Precise
visitor location is neither needed for this pitch nor worth the liability.

**Sequencing:** this only becomes meaningful once there's traffic. Build it
after the domain and SEO, not before — but tag the outbound links early, since
that data can't be reconstructed retroactively.

### 10. Venue addresses **[you]**

Honeys (Hollywood), Canyon (Echo Park) and Rediscover Glendale have no
coordinates — their flyers printed no address and coordinates are never
guessed. Send addresses and they get geocoded and pinned.

### 11. Run the UAT list **[you]**

`~/ff-uat-2026-07-26.md`, written and never run. Report item numbers.

### 12. Curated collections, built for Instagram *(idea, added 2026-12-02, not yet planned)*

Named collections that each work as a recurring Instagram post or series, so
there is a steady reason to post:

| Collection | What it is |
|---|---|
| **FF Picks** | Our favorite events |
| **Under the Radar** | Lesser-known events |
| **Free Flyer** | Free things to do |
| **After Dark** | Nightlife |
| **This Weekend** | Weekly roundup |
| **Singles & Dating** | Things to do this week for singles and dates *(added 2026-12-06)* |

Starting points for planning:

- **FF Picks** already exists: the `/admin` toggle and the front page's
  `★ FF PICKS` filter (see item 7).
- **Free Flyer** could likely be derived from the scraped `price` field.
- **After Dark** could come from start time and category, once times are
  reliable (item 1).
- **Under the Radar** needs a definition: hand-tagged, or a signal such as
  venue size or how few sources list the event.
- **This Weekend** is a date window, and fits the existing carousel kit.
- **Singles & Dating** needs its angle decided. It overlaps with the
  "be a local somewhere" thread above, where the Trends data pointed at
  *non-dating* ways to meet people. Two readings: explicit singles events
  (speed dating, mixers), which are a small pool, or "good first-date and
  meet-people nights" (trivia, comedy, dance nights, workshops), which the
  existing data already has plenty of and which fits that thread. The
  second is probably the stronger weekly post.
- To decide: is each one a web page (`/picks`, `/free` and so on) that the
  post links to, an export from the carousel kit, or both?

### 13. Kit exports for every post format *(idea, added 2026-12-02, not yet planned)*

**Problem:** the kit (`/admin/kit`) draws every slide at one size, 1080×1350
(4:5), as the hardcoded `W`/`H` in `KitClient.tsx` and `CoverSlide.tsx`.
Cropping that to a Reel (9:16) cut it badly.

**Plan by aspect ratio, not by platform.** Most platforms share a few canvases,
so each layout covers many outlets:

| Canvas | Size | Covers |
|---|---|---|
| **Portrait 4:5** | 1080×1350 | IG feed and carousels, Facebook feed, Threads. *This is today's kit.* |
| **Portrait 3:4** | 1080×1440 | IG feed at the taller size its profile grid now shows. Check whether it beats 4:5 |
| **Vertical 9:16** | 1080×1920 | IG Reels and Stories, Facebook Reels and Stories, TikTok (video and photo carousels), Snapchat, YouTube Shorts |
| **Pin 2:3** | 1000×1500 | Pinterest, which suits "things to do in LA" searches |
| **Landscape 1.91:1** | 1200×630 | Link previews (Open Graph), the newsletter, X |

**Notes for planning:**

- **9:16 needs its own layout, not a crop.** Each app's buttons and captions
  cover parts of the frame. Keep text out of roughly the top 250px, the bottom
  400px, and the right 120px (TikTok's button column). Add toggleable
  safe-zone guides to the kit preview.
- **A Reel's cover shows as a 3:4 crop in the profile grid,** so the 9:16
  cover needs its key content centred.
- **The flyer-plus-caption shape changes per canvas.** At 4:5 it's flyer over
  a 300px cream panel. At 9:16 the flyer can sit full-bleed with the caption
  inside the safe zone. At 1.91:1 they go side by side.
- **Export:** a format picker, then a per-slide or zip download named by
  format (`2026-12-05_reel_01.png`).
- **Later:** video (a slow zoom or slide-through as MP4) would make these real
  Reels and TikToks, not stills. It's a bigger build, so do it as a separate
  step.
- **Maybe:** a printable flyer (Letter, or 11×17) for venue windows. It's on
  brand, but it's a different kind of output.
- **Before building:** check each platform's current specs and safe zones,
  because they change often.

### 14. Event data quality, standardization and platform readiness *(added 2026-12-02)*

**Why:** the database is becoming a record of LA's event activity, not just
the backend for the site. As of 2026-12-02: 3,880 events (3,631 past, 249
upcoming), 156 venues, 51 recurring nights, a separate performer table,
promoter text on 2,378 events, and 219 tracked clicks (2026-08-08 to
2026-12-02). Past events are already kept, not deleted. Make the records
reliable and consistent enough to analyse, and later to offer as a data feed.

**Order:** categories first, then the rest.

> **Before you start:** 27 events have `metadata` overwritten with a bare
> flyer URL, and one is dated 2099-07-12. It's a small fix, queued as its own
> task. Do it first or alongside, so the category migration doesn't run over
> broken rows.

#### 14.1 Standardize categories *(first priority)*

`events.event_vibe` is free text written by the scrapers: 806 distinct values,
254 blank, 553 used only once. Only 1,035 of 3,880 (27%) match the existing
canonical list. The top 50 labels cover 68% of events and the top 200 cover
83%, so a mapping table handles most of it and a model pass handles the long
tail.

- **Start from the lists we already have, not a generic taxonomy.**
  `src/features/frequent-flyer/data/vibes.ts` defines 21 canonical vibes, and
  `recurringCategories.ts` defines 12 for recurring nights. Trim or merge to
  about 15 top-level categories that reflect what FF actually covers. Music
  should probably split (live music vs. DJ/nightlife), since it's the biggest
  bucket. Generic categories like Sports may not earn a slot.
- **Keep the original text.** Leave `event_vibe` as is, and add `category`
  (primary) and `categories` (secondary, an array) alongside it.
- **Keep an explicit mapping table** (`category_map`: raw label → canonical).
  Categories are derived from it, so a later taxonomy change means re-running
  the mapping, not losing history. That makes the migration reversible.
- **Validate on the way in.** The scrapers (`master_scout.py`,
  `eventbrite_scout.py`, `ra_scout.py`, `scout_benny.py`, `import_flyers.py`),
  `/api/agent/submit` and the admin editor should all write a canonical
  category. Give the Gemini prompt the closed list.
- **Then simplify what reads it.** `vibeEmoji.ts` keyword matching and the
  `?vibe=` substring match in `/api/v1/events` exist only because the data is
  free text. Both can switch to the canonical field (keep `?vibe=` for
  compatibility).

#### 14.2 Separate source URL from ticket URL

Today `source_url` is the only link (filled on 55% of events). Add
`ticket_url` and keep `source_url` as where we found the event. Migrate by
copying the existing value to whichever field it actually is (for example,
Eventbrite or DICE links are ticket links), then send outbound clicks to the
ticket link.

#### 14.3 Organizers as their own records

Turn `metadata.promoter` text (2,378 events) into an `organizers` table plus an
`event_organizers` join, on the same pattern as `talent` / `event_talent`.
Normalize names automatically, then match ambiguous ones by hand in `/admin`.
That makes it possible to answer: who produces the most events, where, and
with how much traffic.

#### 14.4 Event lifecycle, separate from review

`status` currently mixes review state (`approved` / `pending` / `rejected` /
`planned`). Keep that as review state and add a separate lifecycle field:
`scheduled` / `canceled` / `postponed`. "Happened" comes from the date, so it
doesn't need storing. Add `last_verified_at` per event (venues already have
`last_scouted_at`), set whenever a re-scrape confirms the listing.

**Clear the review backlog:** 1,507 events are pending (39%). Most are
probably past. Bulk-resolve past pending rows to an "expired, unreviewed"
state rather than reviewing them, then review upcoming ones first.

#### 14.5 Page views alongside clicks

**Mostly built already.** PostHog (live since 2026-08-25) records `$pageview`,
`event_opened` (the detail sheet, which page views can't see) and
`outbound_click`, and `link_clicks` keeps clicks in our own database. What's
left: click-through rate per event and per venue (opens ÷ clicks over a stated
period), and deciding whether views also need copying into Supabase so they
join to venues and organizers the way clicks do.

#### 14.6 Collection metrics

Track monthly: events collected, **unique after dedup**, % verified, %
published. The 600–900 events a month since August are raw rows, including
pending, rejected and duplicates, so they overstate coverage.

#### 14.7 API documentation and data rights

`/api/v1/events` (and `/neighborhoods`) already exists with rate limiting.
Document its endpoints, fields, update frequency, limits and versioning.
Before any data feed is offered outside FF, record what FF has the right to
redistribute: our own curation (picks, notes, categories, vibe scores) is
ours, but scraped descriptions and venue or promoter images are not. The
`metadata.image_source` field is a start on that.

---

## P3 — Cleanup

- **Carousel kit finishing touches:** the date-line display font (currently
  Space Grotesk standing in for the Figma face — send the name), and a cover
  slide, either from your artwork or typographic in the FF system.
- **Give `/agents` a home.** It was pulled from the nav and nothing links to it
  now, so it's URL-only and will rot unnoticed. Footer, or the foot of
  `/guides`.
- **Retire the launchd plists** in `services/annex_scout/` once Actions is
  confirmed, so there aren't two schedulers documented.
- **Monthly recurrence.** `recurring_events` only stores `day_of_week`, so
  "second Friday" can't be expressed — Village Well's Open Mic and Board Game
  Night are loaded as dated rows instead. Fine for now; revisit if monthly
  cadences become common.
- **`curation_level` has no value for hand-added events.** The check constraint
  allows only `scraped` / `ff_curated` / `promoted`, so editor-entered events
  are stored as `scraped` with the truth in `metadata.added_by`. Add `manual`
  to the constraint if that bothers you.

---

## P3 — Expanding to other cities

**Recommendation: stay in LA until it's undeniable.** Both goals point at depth,
and a weak second city actively damages the first — "the guy who knows the
events" doesn't survive being visibly wrong about San Francisco. But the
LA-isms are worth pulling into config now: it's about half a day, it makes the
code cleaner regardless, and it keeps the option open for free.

### Already city-agnostic

More than expected. **Neighbourhoods are derived from data, not hardcoded** —
the filter pills build themselves from whatever is in the database
(`HomeClient.tsx`, `EventsPageClient.tsx`, `RecurringEventsTab.tsx`). The map
centres on data. The schema has no LA columns. Series collapsing, flyer
handling, dedup, the SEO layer and the carousel kit are all generic.

### What is LA-bound

| Thing | Where |
|---|---|
| `LA_BOX` bounding box | `src/app/api/agent/submit/route.ts:25`, mirrored in the `/agents` prompt |
| ~41 copy strings | 15 files — "Los Angeles", "ACROSS LA" |
| Venue list | `services/annex_scout/venues.json` |
| Taste manifesto | `services/annex_scout/vibedoc.md` — explicitly "The Soul of the Eastside" |
| Source directory | `src/app/agents/page.tsx` — 19hz LA, RA LA, Songkick LA |
| Brand lockup, guides | Navbar, `GeneratedFlyer`, guide content |

**Do:** extract a `src/lib/city.ts` alongside `site.ts` holding name, bounding
box, default centre, source directory and manifesto pointer. Template the copy
strings off it.

### The actual constraint is people, not code

The pipeline is portable; the value isn't. What makes this good is that someone
who goes out in Echo Park picked those 41 venues and wrote a manifesto naming
vinyl-only sets and hand-drawn flyers. That document *is* the product, and it
can't be written for a city you don't live in — a cloned instance would be
Eventbrite with better typography, competing on completeness, which is exactly
where it loses.

The version that works is **one local curator per city**, each owning their own
`venues.json` and `vibedoc.md`. That means those become per-city database
records rather than repo files — a genuinely different product (a platform for
curators) than one person's curated map.

**The signal to expand is someone in another city asking to run it** — that's
demand rather than speculation, and it solves the curator problem in the same
move, because the person asking is the person with the taste.

---

## Reference: state as of 2026-08-01

- 210 upcoming approved events, 43 venues, 4 guides
- Flyer coverage 80%; start-time coverage 7% on scraped rows
- Venue photo coverage 35/68; per-night images live on
  `recurring_events.metadata.image_url`
- Feed collapses series: 246 raw listings → ~143 cards
- Scout last ran unattended 2026-07-23; everything since was manual
- Live at `frequent-flyer.vercel.app`; `frequentflyerla.com` not yet cut over
