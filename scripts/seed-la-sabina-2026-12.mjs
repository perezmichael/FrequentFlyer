/**
 * Seed La Sabina's December 2026 calendar from its monthly Instagram poster.
 *
 * La Sabina is the evening natural-wine bar inside MillCross Coffee Bar &
 * Kitchen. It has no web calendar — the month goes out as one poster on
 * @lasabinawinebar — so it lives here rather than in the scout's venues.json.
 * The month's lineup poster is attached to every event, except Pour Decisions,
 * which has its own flyer.
 *
 * Pour Decisions is on 12/9, not the 12/16 the poster prints: the post's own
 * caption carries a correction.
 *
 * The weekly Open Tables night (bring your own vinyl, Tuesdays 6pm) is a
 * recurring_events row, written directly below — runSeed only handles one-offs.
 *
 * Flyer: flyer-inbox/la-sabina-2026-12/ (gitignored).
 *
 * Usage:
 *   node scripts/seed-la-sabina-2026-12.mjs --dry-run
 *   node scripts/seed-la-sabina-2026-12.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

const VENUE = 'La Sabina';
const FLYER = 'la-sabina-december.jpg';
const SOURCE_POST = 'https://www.instagram.com/lasabinawinebar/';

const VENUES = [
    { name: VENUE, neighborhood: 'Culver City', address: '11050 Washington Blvd, Culver City, CA 90232' },
];

const ev = (date, start, end, name, extra) => ({
    name, date, start, end, venue: VENUE, flyer: FLYER, url: SOURCE_POST,
    pick: false, ...extra,
});

const EVENTS = [
    ev('2026-12-03', '20:00', '22:00', 'Jazz Night: Geoff Aymar Duo', {
        vibe: 'Live Music', score: 7, performers: ['Geoff Aymar Duo'], promoter: 'Live Studio Sessions',
        description: 'Jazz piano and stand-up bass duo at La Sabina, the natural wine bar inside MillCross.',
    }),
    ev('2026-12-04', '19:00', '22:00', 'Vinyl Nights: DJ France Bee', {
        vibe: 'DJ Night', score: 7, performers: ['France Bee'],
        description: 'Soul, funk and R&B on vinyl from DJ France Bee.',
    }),
    ev('2026-12-09', '14:00', '16:00', '[unfiltered] Guided Coffee Tasting', {
        vibe: 'Workshop', score: 6, promoter: 'MillCross',
        description: 'A guided coffee tasting hosted by the MillCross roasting team.',
    }),
    ev('2026-12-09', '18:00', '21:00', 'Pour Decisions: Guided Wine Tasting', {
        vibe: 'Food & Drink', score: 7, flyer: 'pour-decisions.jpg',
        description: 'Monthly curated natural wine flights and bites, hosted by Hope. Moved to 12/9 from the poster’s 12/16.',
    }),
    ev('2026-12-10', '19:00', '22:00', 'Jazz Night: Rory Glassford Trio', {
        vibe: 'Live Music', score: 7, performers: ['Rory Glassford Trio'], promoter: 'Live Studio Sessions',
        description: 'Drums, bass and guitar trio.',
    }),
    ev('2026-12-11', '18:00', '22:00', 'Ladies Night at La Sabina', {
        vibe: 'Nightlife', score: 8, pick: true, performers: ['Elle S. Dee'],
        description: 'Tarot, piercings and more, with DJ Elle S. Dee on the decks.',
    }),
    ev('2026-12-17', '20:00', '22:00', 'Jazz Night: Luxe.wav Duo', {
        vibe: 'Live Music', score: 7, performers: ['Luxe.wav Duo'], promoter: 'Live Studio Sessions',
        description: 'Guitar and trumpet duo.',
    }),
    ev('2026-12-18', '18:00', '22:00', 'Soul Fusion with Little Los Angeles', {
        vibe: 'DJ Night', score: 8, pick: true, performers: ['GOGO'], promoter: 'Little Los Angeles',
        description: 'Modern soul, Caribbean and Southern cuisine from Little Los Angeles, with DJ GOGO.',
    }),
];

await runSeed({
    inbox: 'flyer-inbox/la-sabina-2026-12',
    source: 'instagram flyer, hand-verified (la sabina dec)',
    venues: VENUES,
    events: EVENTS,
});

// ── Recurring: Open Tables, every Tuesday 6pm ──────────────────────────────
const DRY = process.argv.includes('--dry-run');
const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_KEY;
const AUTH = { apikey: KEY, ...(KEY?.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}) };
const sb = async (p, init = {}) => {
    const r = await fetch(`${URL_}/rest/v1/${p}`, { ...init, headers: { ...AUTH, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
    const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${p}: ${t.slice(0, 200)}`); return t ? JSON.parse(t) : null;
};
if (URL_ && KEY) {
    const [venue] = await sb(`venues?select=id&name=eq.${encodeURIComponent(VENUE)}`);
    const existing = venue
        ? await sb(`recurring_events?select=id&venue_id=eq.${venue.id}&event_name=eq.${encodeURIComponent('Open Tables')}`)
        : [];
    if (existing.length) {
        console.log('\nrecurring = Open Tables (Tue 6pm) — already listed');
    } else if (DRY || !venue) {
        console.log('\nrecurring + Open Tables (Tue 6pm, weekly) — would add');
    } else {
        await sb('recurring_events', {
            method: 'POST',
            body: JSON.stringify({
                event_name: 'Open Tables', venue_id: venue.id, category: 'Vinyl Night',
                day_of_week: 2, start_time: '18:00:00', recurrence: 'weekly', status: 'approved',
                description: 'Bring your own vinyl — sign up and play a few records. Every Tuesday at 6pm at La Sabina.',
                metadata: { source: 'instagram flyer, hand-verified (la sabina dec)' },
            }),
        });
        console.log('\nrecurring + Open Tables (Tue 6pm, weekly) — added');
    }
}
