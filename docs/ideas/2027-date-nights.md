# 2027 focus idea: date nights

**Saved 2026-12-19.** Not started; something to build toward next year.

## The spark

![The tweet that started this](2027-date-nights-spark.png)

A tweet from the founder of a NYC app (@buildyourcorner) said its users,
mostly men, keep asking for **curated date spots with menu prices**. They
aren't lazy or cheap: planning several dates a week on top of normal life is
work, and in a big city the money adds up fast. Her takeaways:

1. Who pays is a live question, so price matters up front.
2. The best date-planning question is "are there any spots you've been wanting
   to try?", which turns the other person's bucket list into the plan.
3. A tool for finding good places accidentally became a date-planning tool.

The LA version has an extra cost NYC doesn't: **distance**. Parking, traffic
and two cars mean a good LA date is usually one neighborhood, start to finish.

## Why FF is already halfway there

- **Organizers are already finding us.** Of the 9 public submissions from
  October to December, 3 were singles or dating events: Quiz & Tell trivia at
  El Compadre, the HONEYJOON singles screening at Now Instant, and Cupid
  Comedy's singles party. There are 12 singles/date-themed events in FF so far.
- **The audience fits.** 78% of Instagram viewers are 25–44, the main
  dating-and-couples age range.
- **The data is mostly there.** Events carry price, time and a map pin, and
  venues have lat/lng, which is enough to pair an event with a spot nearby.
- **The missing piece is restaurants and bars with prices.** FF knows venues
  that host events, not where to eat before or drink after.

## Ideas, roughly smallest first

### Content (no code)
- **Weekly "Date night this week" post.** A new carousel type with 3 tiers:
  under $30 for two, around $75 and a splurge. Use the event slides plus one
  nearby food or drink spot for each.
- **"Spots worth asking about" Reels.** Bucket-list places in one neighborhood,
  built around the "where have you been wanting to try?" question.
- **Valentine's Day 2027 as the launch.** Feb 14 is a Sunday, so it's a full
  Valentine's weekend. Start date-night content in late January and build to it.
- **A singles roundup.** Speed dating, singles trivia, mixers, Cupid Comedy.
  This is a separate audience from couples and probably a separate post.

### Product
- **A "Date night" kit preset.** Event types that work on a date (jazz,
  comedy, wine bars, screenings, workshops for two, trivia), filtered to
  Thu–Sat evenings, with a price shown per two people.
- **"Date night" and "cheap date" in search.** The home search parser
  (`src/features/frequent-flyer/search/lexicon.ts`) could map those phrases to
  topics and a price ceiling, so typing "cheap date this weekend" just works.
- **Before and after pairings.** On an event page: "Dinner nearby" and "Drinks
  after", from a hand-picked list of restaurants and bars within a short walk,
  each with a $–$$$$ level or an average cost for two.
- **Date plans in a neighborhood guide.** A `/guides` format: "A $60 date in
  Highland Park" means a show, a dinner and a nightcap, all walkable, with the
  total.
- **Shareable plans.** Save an event plus a spot and send one link to your
  date. It answers "what are we doing Saturday?" and every share brings in a
  new viewer.
- **A bucket list.** Save spots you want to try and share the list, which is
  the tweet's best question turned into a feature.

### Data and money
- **Start a hand-kept restaurant/bar list** with price level, cost for two,
  vibe (loud, quiet, patio) and reservation link. 50 spots across 6–8
  neighborhoods is enough for a first version. Don't scrape menus at the start.
- **Restaurant partnerships come later.** Featured "date spot of the week"
  placements and reservation referral links are a revenue path once there's
  traffic to show. This fits the AUDIENCE.md point about having something a
  sponsor can be shown.

## Open questions
- Couples, singles, or both? They want different things, so pick one to lead.
- Price per person or per two? Per two is what people planning a date think in.
- Does "date night" become a site section, or stay a post format on Instagram?
- How do we keep restaurant prices current without a lot of upkeep?

## First small test (January)
Before building anything: post one "3 dates under $50 this weekend" carousel in
mid-January and compare saves and shares against the regular weekend post.
Saves are the signal that a post is useful for planning. If it beats the
regular post, build the kit preset and the Valentine's run.
