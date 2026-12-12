/**
 * Seed Long Beach: its first venues and the weekly social nights at them.
 *
 * Long Beach has been almost invisible on the site. The Eventbrite scout only
 * searches 15mi around DTLA (Long Beach is ~20mi out) and no scout venue is
 * there, so the only row was Catalina King, with no pin. These are the
 * repeat-every-week nights that are easiest to show up to alone: trivia, game
 * night, karaoke, run club.
 *
 * Sourced from web search in December 2026 (venue listings, King Trivia /
 * Epic Pub Quiz / America's Pub Quiz listings, Downtown Long Beach Alliance,
 * Visit Long Beach), NOT from the venues' own sites, which weren't reachable
 * from the session that wrote this. So rows go in as status 'pending' and
 * show up in /admin for a check before they go live. Pass --approve once
 * you've confirmed them.
 *
 * Every venue gets neighborhood 'Long Beach', which is what makes
 * /long-beach resolve (getNeighborhoods() tallies approved rows by venue
 * neighborhood).
 *
 * Usage:
 *   NODE_USE_ENV_PROXY=1 SUPABASE_URL=... SUPABASE_SERVICE_KEY=x \
 *     node scripts/seed-long-beach-2026-12.mjs --dry-run
 *   ... node scripts/seed-long-beach-2026-12.mjs              # pending
 *   ... node scripts/seed-long-beach-2026-12.mjs --approve    # live
 */

import { runSeed } from './lib/flyer-seed.mjs';

const SOURCE = 'web research, long beach social nights (dec 2026)';
const DRY = process.argv.includes('--dry-run');
const STATUS = process.argv.includes('--approve') ? 'approved' : 'pending';

const LB = 'Long Beach';
const VENUES = [
    { name: 'The Wicked Wolf', neighborhood: LB, address: '2332 Pacific Ave, Long Beach, CA' },
    { name: 'Trademark Brewing', neighborhood: LB, address: '233 E Anaheim St, Long Beach, CA' },
    { name: 'Beachwood Distilling', neighborhood: LB, address: '3630 Atlantic Ave, Long Beach, CA',
      url: 'https://beachwoodbrewing.com/events.html' },
    { name: 'R Bar', neighborhood: LB, address: '106 W 3rd St, Long Beach, CA' },
    { name: "Alex's Bar", neighborhood: LB, geocodeQuery: "Alex's Bar, Long Beach, CA" },
    { name: 'Long Beach Beer Lab (Wrigley)', neighborhood: LB, address: '518 W Willow St, Long Beach, CA' },
    { name: 'ISM Brewing & Kitchen', neighborhood: LB, geocodeQuery: 'ISM Brewing, Long Beach, CA' },
    // A meeting point, not a bar: the run starts here and ends at Altar Society.
    { name: 'Long Beach Run Club', neighborhood: LB, address: 'Ocean Blvd & Coronado Ave, Long Beach, CA',
      geocodeQuery: '2900 E Ocean Blvd, Long Beach, CA' },
];

// day_of_week: 0=Sun … 6=Sat. start null = time not confirmed, card shows the day only.
const RECURRING = [
    { venue: 'The Wicked Wolf', name: 'Board Game Night', category: 'Game Night', day: 3, start: null,
      description: 'Weekly board game night with several tables going. Buy a drink, pull up a chair; solo arrivals get folded into a game.' },
    { venue: 'Trademark Brewing', name: 'King Trivia', category: 'Trivia', day: 3, start: '19:00',
      description: 'Free pub quiz hosted by King Trivia, with prizes from the brewery.' },
    { venue: 'Long Beach Beer Lab (Wrigley)', name: 'Epic Pub Quiz', category: 'Trivia', day: 3, start: '19:00',
      description: 'Pen-and-paper trivia hosted by Epic Pub Quiz.' },
    { venue: 'R Bar', name: 'Trivia Night', category: 'Trivia', day: 3, start: '20:00',
      description: 'Free weekly trivia downtown.' },
    { venue: "Alex's Bar", name: 'Brain Party Trivia', category: 'Trivia', day: 3, start: '18:30',
      description: 'Weekly trivia at the Anaheim St punk bar.' },
    { venue: "Alex's Bar", name: 'Karaoke', category: 'Karaoke', day: 2, start: '20:00',
      description: 'Weekly karaoke; a big, friendly crowd.' },
    { venue: 'Beachwood Distilling', name: 'Trivia Night', category: 'Trivia', day: 2, start: '19:00',
      description: 'Free trivia hosted by Thinky Drinky in Bixby Knolls.' },
    { venue: 'ISM Brewing & Kitchen', name: 'Epic Pub Quiz', category: 'Trivia', day: 1, start: '19:00',
      description: 'Monday trivia hosted by Epic Pub Quiz.' },
    { venue: 'Long Beach Run Club', name: 'Long Beach Run Club', category: 'Run Club', day: 2, start: '19:00',
      description: 'Free social run along the water from Ocean & Coronado; no membership, solo runners welcome. Usually ends with a drink at Altar Society on Pine.' },
];

await runSeed({ inbox: 'flyer-inbox/long-beach-2026-12', source: SOURCE, venues: VENUES, events: [] });

// ── Recurring nights ────────────────────────────────────────────────────────
const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_KEY;
const AUTH = { apikey: KEY, ...(KEY?.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}) };
const sb = async (p, init = {}) => {
    const r = await fetch(`${URL_}/rest/v1/${p}`, { ...init, headers: { ...AUTH, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
    const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${p}: ${t.slice(0, 200)}`); return t ? JSON.parse(t) : null;
};
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

console.log(`\nRecurring nights (status: ${STATUS}):`);
for (const r of RECURRING) {
    const label = `${r.name} @ ${r.venue} (${DAYS[r.day]}${r.start ? ` ${r.start}` : ''})`;
    const [venue] = await sb(`venues?select=id&name=eq.${encodeURIComponent(r.venue)}`);
    if (!venue) { console.log(`recurring + ${label} — would add (venue is new)`); continue; }

    const [existing] = await sb(
        `recurring_events?select=id,status&venue_id=eq.${venue.id}&event_name=eq.${encodeURIComponent(r.name)}&day_of_week=eq.${r.day}`
    );
    if (existing) {
        // Re-running with --approve promotes rows this script left pending.
        if (STATUS === 'approved' && existing.status === 'pending') {
            console.log(`recurring ~ ${label} — pending → approved`);
            if (!DRY) await sb(`recurring_events?id=eq.${existing.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) });
        } else {
            console.log(`recurring = ${label} — already listed (${existing.status})`);
        }
        continue;
    }
    console.log(`recurring + ${label}${DRY ? ' — would add' : ''}`);
    if (DRY) continue;
    await sb('recurring_events', {
        method: 'POST',
        body: JSON.stringify({
            event_name: r.name, venue_id: venue.id, category: r.category, day_of_week: r.day,
            start_time: r.start ? `${r.start}:00` : null, recurrence: 'weekly', status: STATUS,
            description: r.description, metadata: { source: SOURCE },
        }),
    });
}
if (DRY) console.log('\nNothing was written. Re-run without --dry-run to apply.');
