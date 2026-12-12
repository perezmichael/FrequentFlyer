/**
 * Seed Long Beach: its first venues, their weekly social nights, and the
 * dated events on their calendars through early February 2027.
 *
 * Long Beach has been almost invisible on the site. The Eventbrite scout only
 * searches 15mi around DTLA (Long Beach is ~20mi out) and no scout venue was
 * there, so the only row was Catalina King, with no pin.
 *
 * Everything below was read off the venue's (or host's) own calendar on
 * 2026-12-12, not off aggregators. Several aggregator claims turned out wrong
 * and were dropped: ISM's "Monday Epic Pub Quiz" isn't on ISM's calendar; Beer
 * Lab's Wednesday quiz is America's Pub Quiz, not Epic. Nights that only an
 * aggregator vouches for (R Bar, Alex's Bar, Altar Society) are left out.
 *
 *   Beachwood Distilling  beachwoodbrewing.com/events.html
 *   Trademark Brewing     its Eventbrite organizer page (trivia, yoga, cornhole)
 *   ISM Brewing           ism.beer/events
 *   Long Beach Beer Lab   lbbeer.com (schedule is in its event images)
 *   The Wicked Wolf       Long Beach Board Gamers' listings on lbcvibe.com
 *   Brushstrokes + Bev.   brushstrokesandbevs.com/sign-up (paint nights; start
 *                         times read off each painting's flyer, which differ
 *                         from the site's listed 7–9pm hours by venue)
 *   Pop!Art Studios       popartstudioslbc.com event pages
 *   Long Beach Run Club   Downtown Long Beach Alliance, Aug 2026
 *
 * Flyers: flyer-inbox/long-beach-2026-12/ (gitignored). Weekly nights carry
 * their flyer in metadata.image_url, which getRecurringEvents() prefers over
 * the venue photo.
 *
 * Every venue gets neighborhood 'Long Beach', which is what makes
 * /long-beach resolve.
 *
 * Usage:
 *   NODE_USE_ENV_PROXY=1 SUPABASE_URL=... SUPABASE_SERVICE_KEY=x \
 *     node scripts/seed-long-beach-2026-12.mjs --dry-run
 *   ... node scripts/seed-long-beach-2026-12.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { runSeed, ROOT } from './lib/flyer-seed.mjs';

const SOURCE = 'venue sites, hand-verified (long beach dec 2026)';
const INBOX = 'flyer-inbox/long-beach-2026-12';
const DRY = process.argv.includes('--dry-run');

const LB = 'Long Beach';
const BW = 'Beachwood Distilling';
const TM = 'Trademark Brewing';
const ISM = 'ISM Brewing';
const LBBL = 'Long Beach Beer Lab (Wrigley)';
const LBBZ = 'Long Beach Beer Lab (Zaferia)';
const WW = 'The Wicked Wolf';
const AA = 'Ambitious Ales';
const ATTIC = 'The Attic';
const GAUCHO = 'Gaucho Beach';
const MODICA = "Modica's Restaurant";
const DW = 'District Wine';
const HARE = 'The Hare';
const HYATT = 'Hyatt Centric The Pike Long Beach';
const RUN = 'Long Beach Run Club';

const VENUES = [
    { name: BW, neighborhood: LB, address: '3630 Atlantic Ave, Long Beach, CA 90807', url: 'https://beachwoodbrewing.com/events.html' },
    { name: TM, neighborhood: LB, address: '233 E Anaheim St, Long Beach, CA 90813', url: 'https://trademarkbrewing.com/pages/long-beach-brewery-events' },
    { name: ISM, neighborhood: LB, address: '210 E 3rd St Unit A, Long Beach, CA 90802', url: 'https://ism.beer/events',
      geocodeQuery: '210 E 3rd St, Long Beach, CA' },
    { name: LBBL, neighborhood: LB, address: '518 W Willow St, Long Beach, CA 90806', url: 'https://www.lbbeer.com' },
    { name: LBBZ, neighborhood: LB, address: '4000 E Anaheim St Ste 1a, Long Beach, CA 90804', url: 'https://www.lbbeer.com',
      geocodeQuery: '4000 E Anaheim St, Long Beach, CA' },
    { name: WW, neighborhood: LB, address: '2332 Pacific Ave, Long Beach, CA 90806' },
    { name: AA, neighborhood: LB, address: '4019 Atlantic Ave, Long Beach, CA 90807' },
    { name: ATTIC, neighborhood: LB, address: '3441 E Broadway, Long Beach, CA 90803' },
    { name: GAUCHO, neighborhood: LB, address: '780 E Shoreline Dr, Long Beach, CA 90802' },
    { name: MODICA, neighborhood: LB, address: '455 E Ocean Blvd, Long Beach, CA 90802' },
    { name: DW, neighborhood: LB, address: '144 Linden Ave, Long Beach, CA 90802' },
    { name: HARE, neighborhood: LB, address: '1800 E Broadway, Long Beach, CA 90802' },
    { name: HYATT, neighborhood: LB, address: '285 Bay St, Long Beach, CA 90802' },
    // A meeting point, not a bar: the run starts and finishes here.
    { name: RUN, neighborhood: LB, address: 'Ocean Blvd & Coronado Ave, Long Beach, CA',
      geocodeQuery: '2900 E Ocean Blvd, Long Beach, CA' },
];

// ── Dated events ────────────────────────────────────────────────────────────
const ev = (date, start, end, name, venue, extra) => ({ name, date, start, end, venue, pick: false, score: 7, ...extra });

// Brushstrokes + Beverages paint nights in Long Beach. Far Field (Lawndale) and
// private bookings are skipped. bb-N matches the Nth item on their calendar.
const BB_URL = slug => `https://www.brushstrokesandbevs.com/sign-up/${slug}`;
// Start times as printed on each flyer: they go by venue, not by the site's hours.
const PAINT_TIMES = {
    [ATTIC]: ['19:00', '21:00'], [TM]: ['19:00', '21:00'], [HYATT]: ['19:00', '21:00'],
    [HARE]: ['18:00', '20:00'], [DW]: ['18:00', '20:00'], [GAUCHO]: ['18:00', '20:00'],
    [MODICA]: ['13:30', '15:30'],
};
const paint = (date, sunday, title, venue, slug, n, extra = {}) => ev(
    date, ...PAINT_TIMES[venue], `Paint Night: ${title}`, venue, {
        vibe: 'Workshops & Classes', price: '$40', promoter: 'Brushstrokes + Beverages', age: '21+',
        flyer: `bb-${n}.${[7, 9, 15, 17, 19, 21, 27, 28].includes(n) ? 'jpg' : 'webp'}`, url: BB_URL(slug),
        description: `Step-by-step paint & sip: learn to paint “${title}” on a 16×20 canvas, all materials included, no experience needed. Hosted by Brushstrokes + Beverages, Long Beach's original paint & sip.`,
        ...extra,
    });
const ATTIC_NOTE = ' On The Attic’s outdoor patio (no indoor backup).';
const GAUCHO_NOTE = ' On Gaucho Beach’s patio, by the water. Outdoor only.';
const DW_NOTE = ' On District Wine’s parklet in the East Village. $20 food/drink minimum and 20% gratuity.';
const TM_NOTE = ' One drink from Trademark required.';
const PET = (date, n, slug) => ev(date, '19:00', '21:00', 'Paint Night: PAINT your PET', HYATT, {
    vibe: 'Workshops & Classes', price: '$50', promoter: 'Brushstrokes + Beverages', age: '21+',
    flyer: `bb-${n}.webp`, url: BB_URL(slug),
    description: 'Paint a portrait of your pet: they trace your photo onto a 9×12 canvas ahead of time, you fill it in. Indoors at the Watercraft Bar in Hyatt Centric The Pike. Email the photo after buying.',
});

const EVENTS = [
    // Beachwood
    ev('2026-12-16', '19:00', '22:00', 'Survivor 51 Finale Watch Party', BW, {
        vibe: 'Community', flyer: 'bw-survivor.png', url: 'https://beachwoodbrewing.com/events.html',
        description: 'The Survivor season finale on every TV with sound. Pregame at 7 with games, challenges, specialty cocktails and Hidden Immunity Idol hunts; the show starts at 8. Arrive early.',
    }),

    // Trademark: blind-draw cornhole, every other Wednesday through Jan 27
    ...['2026-12-16', '2026-12-30', '2027-01-13', '2027-01-27'].map(d => ev(d, '18:00', '21:00', 'Blind Draw Cornhole Tournament', TM, {
        vibe: 'Sports', promoter: 'Long Beach Cornhole', flyer: 'tm-cornhole.jpg',
        url: 'https://www.eventbrite.com/e/cornhole-tournaments-at-trademark-brewing-tickets-1451211124539',
        description: 'Bi-weekly "switcholio" cornhole: partners are drawn at random each round, so come solo. Hosted by @longbeachcornhole.',
    })),

    // ISM: monthly nights, as dated one-offs (recurring_events can't say "2nd Thursday")
    ev('2026-12-12', '12:00', '14:00', 'Bad Santa Run/Crawl', ISM, {
        vibe: 'Holiday & Seasonal', url: 'https://ism.beer/events',
        description: 'A three-brewery holiday loop: bring a new unwrapped toy ($10+) to your home brewery for a 5oz pour, trade up to two more at the other stops. Santa suits and ugly sweaters encouraged. Toys go to a local nonprofit.',
    }),
    ev('2026-12-18', '19:00', '21:00', 'Old Skool Hip Hop with DJ JasperX', ISM, {
        vibe: 'DJ Night', performers: ['DJ JasperX'], url: 'https://ism.beer/events',
        description: 'Third-Friday night: Long Beach’s DJ JasperX spins old school hip-hop with live scratching.',
    }),
    ev('2027-01-08', '18:00', '21:00', 'Cumbia Night with Cello Azul', ISM, {
        vibe: 'Live Music', performers: ['Cello Azul'], url: 'https://ism.beer/events',
        description: 'ISM’s monthly cumbia night, second Fridays, led by Cello Azul.',
    }),
    ev('2027-01-09', '13:00', '16:00', 'Live Music: Kevin Wood', ISM, {
        vibe: 'Live Music', performers: ['Kevin Wood'], url: 'https://ism.beer/events',
        description: 'Second-Saturday afternoons with Kevin Wood, the “Human Jukebox,” taking requests on keys.',
    }),
    ev('2027-01-14', '19:00', '21:00', 'Drag Bingo', ISM, {
        vibe: 'Nightlife', url: 'https://ism.beer/events',
        description: 'Monthly drag bingo, second Thursdays. A slightly raunchy good time.',
    }),
    ev('2027-01-15', '19:00', '21:00', 'Old Skool Hip Hop with DJ JasperX', ISM, {
        vibe: 'DJ Night', performers: ['DJ JasperX'], url: 'https://ism.beer/events',
        description: 'Third-Friday night: Long Beach’s DJ JasperX spins old school hip-hop with live scratching.',
    }),

    // Long Beach Beer Lab: line dancing, every 4th Sunday
    ...['2026-12-27', '2027-01-24'].map(d => ev(d, '18:00', '20:00', 'Line Dancing', LBBL, {
        vibe: 'Dance Party', price: 'Free', flyer: 'lbbl-line-dancing.png', url: 'https://www.lbbeer.com',
        description: 'Free line dancing every 4th Sunday. Boots, beers and big yeehaw energy. No cover.',
    })),

    // Pop!Art Studios
    ev('2026-12-17', '18:00', '21:00', 'Naughty or Nice Grinch Paint Night', AA, {
        vibe: 'Workshops & Classes', price: '$24.60', promoter: 'Pop!Art Studios', flyer: 'pa-grinch.jpg',
        url: 'https://www.popartstudioslbc.com/event-details/naughty-or-nice-grinch-paint-night-at-ambitious-ales',
        description: 'Mean Grinch vs. Nice Grinch: pick a team and paint it, guided step by step. Ambitious Ales beer, Thunderbolt Pizza, trivia and prizes. Financial-assistance tickets available.',
    }),
    ev('2026-12-23', '18:00', '21:00', 'Starry Christmas Paint Night', LBBZ, {
        vibe: 'Workshops & Classes', price: '$25.63', promoter: 'Pop!Art Studios', flyer: 'pa-starry.jpg',
        url: 'https://www.popartstudioslbc.com/event-details/starry-christmas-paint-night-at-long-beach-beer-lab-zaferia-2',
        description: 'Paint a Christmas take on Van Gogh’s Starry Night. Happy-hour prices for painters all night, plus pizza, games, trivia and prizes. Financial-assistance tickets available.',
    }),

    // Brushstrokes + Beverages
    paint('2026-12-15', false, 'Naples Canal Holiday Lights', ATTIC, 'naples-canal-holiday-lights-4', 1,
        { description: 'Paint the Naples canal holiday lights, step by step, all materials included. SOLD OUT as of Dec 12.' + ATTIC_NOTE }),
    paint('2026-12-17', false, 'Serenity', GAUCHO, 'serenity', 2),
    PET('2026-12-18', 3, 'paint-your-pet'),
    paint('2026-12-20', true, 'Naples Canal Holiday Lights', MODICA, 'naples-canal-holiday-lights-5', 5),
    paint('2026-12-23', false, 'Abstract Holly', TM, 'abstract-holly', 6),
    paint('2026-12-29', false, "Let's Celebrate", ATTIC, 'lets-celebrate', 8),
    paint('2027-01-03', true, "Aloha Hawai'i", MODICA, 'aloha-hawaii', 9),
    paint('2027-01-05', false, 'Tropical Sunset', HARE, 'tropical-sunset', 10),
    paint('2027-01-07', false, 'Balloon Ride', TM, 'balloon-ride', 11),
    paint('2027-01-11', false, 'Beach Vibes', DW, 'beach-vibes', 13),
    paint('2027-01-12', false, 'Valley Blossoms', ATTIC, 'valley-blossoms', 14),
    paint('2027-01-14', false, 'Under the Stars', GAUCHO, 'under-the-stars', 15),
    paint('2027-01-15', false, 'Dock of the Bay', HYATT, 'dock-of-the-bay', 16),
    paint('2027-01-17', true, 'Sea Grass', MODICA, 'sea-grass', 18),
    paint('2027-01-19', false, 'LA Sunset', HARE, 'la-sunset', 19),
    paint('2027-01-21', false, 'Serenity', TM, 'serenity-2', 20),
    paint('2027-01-25', false, 'Island Breeze', DW, 'island-breeze', 22),
    paint('2027-01-26', false, 'Year of the Goat', ATTIC, 'year-of-the-goat', 23),
    paint('2027-01-28', false, 'Crashing Waves', GAUCHO, 'crashing-waves', 24),
    PET('2027-01-29', 25, 'paint-your-pet-2'),
    paint('2027-01-31', true, 'Good Vibes', MODICA, 'good-vibes', 26),
    paint('2027-02-02', false, 'California Poppies', HARE, 'california-poppies', 27),
    paint('2027-02-04', false, 'Joshua Tree', TM, 'joshua-tree', 28),
].map(e => {
    // Venue-specific rules from each Brushstrokes listing.
    if (e.promoter !== 'Brushstrokes + Beverages' || e.name.includes('PET') || e.description.includes('SOLD OUT')) return e;
    const note = { [ATTIC]: ATTIC_NOTE, [GAUCHO]: GAUCHO_NOTE, [DW]: DW_NOTE, [TM]: TM_NOTE }[e.venue] || '';
    return { ...e, description: e.description + note };
});

// ── Weekly nights (recurring_events) ────────────────────────────────────────
// day: 0=Sun … 6=Sat
const RECURRING = [
    { venue: BW, name: 'Trivia Night', category: 'Trivia', day: 2, start: '19:00', end: null, flyer: 'bw-trivia.png',
      description: 'Free trivia hosted by @thinkydrinky, with prizes. $6 pints and $8 classic cocktails with food.' },
    { venue: BW, name: 'Live Music Fridays', category: 'Live Music', day: 5, start: '19:00', end: null, flyer: 'bw-live-music.png',
      description: 'Free live music with rotating artists in Bixby Knolls.' },
    { venue: TM, name: 'King Trivia', category: 'Trivia', day: 3, start: '19:00', end: '21:00', flyer: 'tm-trivia.jpg',
      description: 'Free pub quiz hosted by King Trivia, with prizes from the brewery.' },
    { venue: TM, name: 'Brewery Yoga', category: 'Yoga', day: 6, start: '11:00', end: null, flyer: 'tm-yoga.png',
      description: '$15 for class and a recovery beer. Book on Eventbrite.' },
    { venue: ISM, name: 'Shuffleboard Tournament', category: 'Game Night', day: 2, start: '18:00', end: '20:00', flyer: null,
      description: 'Weekly shuffleboard tourney with prizes for first and second. All skill levels welcome.' },
    { venue: LBBL, name: "America's Pub Quiz", category: 'Trivia', day: 3, start: '19:00', end: '21:00', flyer: 'lbbl-trivia.png',
      description: 'Trivia night at the Wrigley Beer Lab. No cover.' },
    { venue: WW, name: 'Board Game Night', category: 'Game Night', day: 3, start: '18:00', end: '21:00', flyer: 'ww-games.jpg',
      description: 'Long Beach Board Gamers run several tables upstairs: take the heavy door just inside to the right, up one flight, to the room by the patio. Sign in, grab a name tag, buy at least one drink. Bring a game to teach if you like. RSVP, as spots are limited.' },
    { venue: RUN, name: 'Long Beach Run Club', category: 'Run Club', day: 2, start: '19:00', end: null, flyer: null,
      description: 'Free social run that starts and finishes at Ocean & Coronado, often along the beach path at sunset or out to Lions Lighthouse. All levels; just show up. Drinks after, often at Altar Society.' },
];

await runSeed({ inbox: INBOX, source: SOURCE, venues: VENUES, events: EVENTS });

// ── Recurring nights ────────────────────────────────────────────────────────
const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_KEY;
const AUTH = { apikey: KEY, ...(KEY?.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}) };
const sb = async (p, init = {}) => {
    const r = await fetch(`${URL_}/rest/v1/${p}`, { ...init, headers: { ...AUTH, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
    const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${p}: ${t.slice(0, 200)}`); return t ? JSON.parse(t) : null;
};

/** Same content-addressed path as flyer-seed.mjs, so a re-run reuses the object. */
async function uploadImage(file) {
    const buf = fs.readFileSync(path.join(ROOT, INBOX, file));
    const [mime, ext] = buf[0] === 0xff ? ['image/jpeg', 'jpg']
        : buf[0] === 0x89 ? ['image/png', 'png']
        : buf.slice(8, 12).toString() === 'WEBP' ? ['image/webp', 'webp'] : [null, null];
    if (!mime) throw new Error(`${file} is not a JPEG, PNG or WebP`);
    const objectPath = `flyers/shared/${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16)}.${ext}`;
    if (!DRY) {
        const r = await fetch(`${URL_}/storage/v1/object/event-flyers/${objectPath}`, {
            method: 'POST', headers: { ...AUTH, 'Content-Type': mime, 'x-upsert': 'true' }, body: buf,
        });
        if (!r.ok) throw new Error(`upload ${file}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    }
    return `${URL_}/storage/v1/object/public/event-flyers/${objectPath}`;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
console.log('\nRecurring nights:');
for (const r of RECURRING) {
    const label = `${r.name} @ ${r.venue} (${DAYS[r.day]} ${r.start})${r.flyer ? '' : '  [no flyer]'}`;
    const [venue] = await sb(`venues?select=id&name=eq.${encodeURIComponent(r.venue)}`);
    if (!venue) { console.log(`recurring + ${label} — would add (venue is new)`); continue; }
    const image_url = r.flyer ? await uploadImage(r.flyer) : null;
    const [existing] = await sb(
        `recurring_events?select=id,metadata&venue_id=eq.${venue.id}&event_name=eq.${encodeURIComponent(r.name)}&day_of_week=eq.${r.day}`
    );
    if (existing) {
        const fill = image_url && !existing.metadata?.image_url;
        console.log(`recurring = ${label} — already listed${fill ? ', adding its flyer' : ''}`);
        if (fill && !DRY) await sb(`recurring_events?id=eq.${existing.id}`, {
            method: 'PATCH', body: JSON.stringify({ metadata: { ...existing.metadata, image_url } }),
        });
        continue;
    }
    console.log(`recurring + ${label}${DRY ? ' — would add' : ''}`);
    if (DRY) continue;
    await sb('recurring_events', {
        method: 'POST',
        body: JSON.stringify({
            event_name: r.name, venue_id: venue.id, category: r.category, day_of_week: r.day,
            start_time: `${r.start}:00`, end_time: r.end ? `${r.end}:00` : null,
            recurrence: 'weekly', status: 'approved', description: r.description,
            metadata: { source: SOURCE, ...(image_url ? { image_url } : {}) },
        }),
    });
}
if (DRY) console.log('\nNothing was written. Re-run without --dry-run to apply.');
