/**
 * Instagram flyers for Mon 12/7 – Sun 12/13, 2026 — 18 events, hand-read off
 * the posters. Nothing is stamped as a pick here; picks are decided per post.
 *
 * Where a flyer leaves out the address, the venue line says where it came
 * from. Held back (in flyer-inbox as _hold-*):
 *   - PSL Paint & Sip (Thu 12/10): "Pasadena, CA — RSVP at link in bio", no address.
 *   - Pretty Girls Love To Give (Sat 12/12): "Lousia Coffee & Roasters" can't
 *     be found under that name.
 *
 * Also adds Playspace (The Elysian, Mondays 5–7pm) as a weekly recurring night.
 *
 * Usage:
 *   node scripts/seed-dec-7-13-batch.mjs --dry-run
 *   node scripts/seed-dec-7-13-batch.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

const VENUES = [
    // Already in the database.
    { name: 'Echo Park Lake' },
    { name: 'The Airliner' },
    { name: 'The Elysian' },
    { name: 'Tabula Rasa Bar' },
    { name: 'Revenge Of' },
    // New.
    { name: 'Broad Street Coffee Co', neighborhood: 'Malibu', address: '3888 Cross Creek Rd, Malibu, CA 90265' },
    { name: 'The Sardine', neighborhood: 'San Pedro', address: '1101 S Pacific Ave, San Pedro, CA 90731' },
    { name: 'Brewyard Beer Company', neighborhood: 'Glendale', address: '906 Western Ave, Glendale, CA 91201' }, // from la.nerdnite.com
    { name: 'Suá', neighborhood: 'Larchmont', address: '144 N Larchmont Blvd, Los Angeles, CA 90004' },
    { name: 'Florence Osteria', neighborhood: 'Beverly Grove', address: '8265 Beverly Blvd, Los Angeles, CA 90048' }, // from its own listings
    { name: 'Heavy Manners Library', neighborhood: 'Echo Park', address: '1200 N Alvarado St, Unit D, Los Angeles, CA 90026', geocodeQuery: '1200 N Alvarado St, Los Angeles, CA 90026' }, // from press listings
    { name: 'Nan Bar', neighborhood: 'West Adams', address: '5413 W Adams Blvd, Los Angeles, CA 90016' },
    { name: 'The Love Song', neighborhood: 'Downtown', address: '450 S Main St, Los Angeles, CA 90013' }, // from its listings
    { name: 'Sid the Cat Auditorium', neighborhood: 'South Pasadena', address: '1022 El Centro St, South Pasadena, CA 91030' },
    { name: 'Philosophical Research Society', neighborhood: 'Los Feliz', address: '3910 Los Feliz Blvd, Los Angeles, CA 90027' },
    { name: '1801 Sunset Blvd, Echo Park', neighborhood: 'Echo Park', address: '1801 W Sunset Blvd, Los Angeles, CA 90026' }, // flyer names no venue; "Sticky Rice Stage" at this address was an Echo Park Rising festival stage
    { name: '1055 E Walnut St, Pasadena', neighborhood: 'Pasadena', address: '1055 E Walnut St, Pasadena, CA 91106' },
];

const S = 'instagram flyer, hand-verified (dec 7-13 batch)';
const EVENTS = [
    // Mon 12/7
    {
        name: 'Playspace: Free Weekly Clown Jam', date: '2026-12-07', start: '17:00', end: '19:00', venue: 'The Elysian',
        vibe: 'Comedy', price: 'Free', pick: false, score: 6, flyer: 'playspace-elysian.webp',
        description: 'A free weekly clown jam in the Skunk Room: bring your bits, improvise to music, devise in groups.',
    },
    // Tue 12/8
    {
        name: 'Synths & Punks: Neo Filth, L.I.E, Cure for Youth, Affair 19', date: '2026-12-08', start: '19:00', venue: 'The Sardine',
        vibe: 'Live Music', price: '$12', age: '21+', pick: false, score: 7, flyer: 'synths-and-punks-sardine.jpg',
        performers: ['Neo Filth', 'L.I.E', 'Cure for Youth', 'Affair 19'],
        description: 'Synths and punks in San Pedro, with L.I.E in from Portland.',
    },
    {
        name: 'Nerd Nite LA', date: '2026-12-08', start: '20:00', venue: 'Brewyard Beer Company',
        vibe: 'Talk', price: '$15', pick: false, score: 7, flyer: 'nerd-nite-la.jpg',
        performers: ['Dr. Austin Lawrence', 'Juno Brower', 'Paul Haddad'],
        description: '"Presentations with libations": human evolution, saving LA’s neon signs, and the rise and fall of LA freeways.',
    },
    {
        name: 'Death Café', date: '2026-12-08', start: '18:00', venue: 'Heavy Manners Library',
        vibe: 'Community', pick: false, score: 6, flyer: 'death-cafe-heavy-manners.jpg',
        description: 'A free-form space to talk about grief and death.',
    },
    // Wed 12/9
    {
        name: 'Rock Nite: Dylan Dunn, AJ James, Best Dad', date: '2026-12-09', venue: 'The Airliner',
        vibe: 'Live Music', pick: false, score: 7, flyer: 'airliner-rock-nite.jpg',
        performers: ['Dylan Dunn', 'AJ James', 'Best Dad'],
        description: 'Rock night at The Airliner with Dylan Dunn, AJ James and Best Dad.',
    },
    // Thu 12/10
    {
        name: 'Stella Groove × Florence Osteria', date: '2026-12-10', venue: 'Florence Osteria',
        vibe: 'Dance Party', pick: false, score: 6, promoter: 'Stella Groove', flyer: 'stella-groove-florence.jpg',
        description: 'Dress to impress — suits, dresses, time to boogie. Seriously: if you don’t dress up, you can’t come in.',
    },
    {
        name: 'Infinite Expansion: Intergalactic Vinyl Explorations', date: '2026-12-10', start: '21:00', venue: 'Nan Bar',
        vibe: 'DJ Night', pick: false, score: 7, flyer: 'infinite-expansion-nan-bar.jpg',
        performers: ['DJ PJ Shooter', 'Mosspiglet'],
        description: 'Vinyl from DJ PJ Shooter and Mosspiglet, guest bartender Surreal Will, a food truck and happy hour specials.',
    },
    {
        name: 'Winter Break: MORE! Wrestling', date: '2026-12-10', start: '20:00', venue: 'Sid the Cat Auditorium',
        vibe: 'Performance', pick: false, score: 8, promoter: 'MORE! Wrestling', flyer: 'winter-break-more-wrestling.jpg',
        description: 'MORE! Wrestling’s Winter Break card. Doors 7pm, first bell 8pm.',
    },
    // Fri 12/11
    {
        name: 'Warm Sake Night w/ Skurnik Sake + Ken’s Ramen', date: '2026-12-11', start: '17:00', end: '20:00', venue: 'Tabula Rasa Bar',
        vibe: 'Food & Drink', pick: false, score: 7, flyer: 'warm-sake-night-tabula-rasa.jpg',
        description: 'Warm sake from Skurnik and ramen from Ken’s Ramen.',
    },
    {
        name: 'Together Pangea After Party w/ Rocket Pop! + Late Nite Karaoke', date: '2026-12-11', venue: 'The Love Song',
        vibe: 'Nightlife', pick: false, score: 7, flyer: 'rocket-pop-love-song.jpg', performers: ['Rocket Pop!'],
        description: 'The after party for Together Pangea at the Regent next door: Rocket Pop!, then late-night karaoke.',
    },
    {
        name: 'Under the Mistletoe After Party', date: '2026-12-11', start: '22:00', end: '02:00', venue: '1801 Sunset Blvd, Echo Park',
        vibe: 'DJ Night', price: 'Free', age: '21+', pick: false, score: 7, flyer: 'under-the-mistletoe-sticky-rice.jpg',
        performers: ['Pool Girl', 'Missed Shot', 'Opery'], promoter: 'Indie Hourzz, Make Out Music, Sprawl, +1 Presents',
        description: 'DJ sets from Pool Girl, a b2b with Missed Shot, Opery and a special guest.',
    },
    {
        name: 'Something Else? No. 4: Portals', date: '2026-12-11', start: '20:00', venue: 'Philosophical Research Society',
        vibe: 'Reading', pick: false, score: 7, flyer: 'something-else-portals.webp',
        performers: ['Mads Gobbo', 'Jonathan Parks-Ramage', 'Erini Sappho Katopodis', 'Toni-Marie Gallardo', 'Rax Ishida Will', 'Christina Catherine Martinez', 'Sarah Earl Dealy'],
        description: 'A reading series on the theme of portals, hosted by AC Lamberty.',
    },
    // Sat 12/12
    {
        name: 'Central American Holiday Fest', date: '2026-12-12', start: '12:00', end: '17:00', venue: 'Echo Park Lake',
        vibe: 'Market', price: 'Free', pick: false, score: 8, promoter: 'Office of Councilmember Hugo Soto-Martinez',
        flyer: 'central-american-holiday-fest.jpg',
        description: 'Food vendors, merchandise, local organizations, resources and music at Echo Park Lake.',
    },
    {
        name: 'Revenge of Santa Village', date: '2026-12-12', start: '17:00', end: '21:00', venue: 'Revenge Of',
        vibe: 'Market', pick: false, score: 8, flyer: 'revenge-of-santa-village.jpg',
        description: 'Yuletide shopping at the comic and pinball shop: a vendor market (Already Dead Tapes, John F Malta, Coma Vvitch, Disperse Home Media and more), free hot cocoa and cookies from And Destroy, falling snow and Santa.',
    },
    {
        name: 'Make Your Own Souvenir Shirt Pop-Up', date: '2026-12-12', start: '11:00', end: '18:00', venue: 'Broad Street Coffee Co',
        vibe: 'Market', pick: false, score: 6, flyer: 'souvenir-shirt-broad-street.jpg',
        description: 'Pick your hand-drawn critters and make your own souvenir shirt.',
    },
    // Sun 12/13
    {
        name: 'Asian American Girl Club Holiday Market', date: '2026-12-13', start: '10:00', end: '15:00', venue: 'Suá',
        vibe: 'Market', pick: false, score: 8, promoter: 'Asian American Girl Club', flyer: 'aagc-holiday-market.jpg',
        description: 'AAGC’s annual holiday market: favorite brands and small businesses, giveaways and a special AAGC matcha.',
    },
    {
        name: 'Breathwork, Soundbath & Manifestation: Intention Setting for 2027', date: '2026-12-13', start: '15:00', venue: '1055 E Walnut St, Pasadena',
        vibe: 'Workshop', pick: false, score: 6, promoter: 'The Peoples Healer Workshop', flyer: 'peoples-healer-breathwork.jpg',
        performers: ['Nadia Elhawary', 'Lala Romero'],
        description: 'Hosted by Nadia Elhawary with Lala Romero. The flyer reads "3:00PM ★ 7PM".',
    },
];

await runSeed({ inbox: 'flyer-inbox/dec-7-13-batch', source: S, venues: VENUES, events: EVENTS });

// ── Recurring: Playspace, Mondays 5–7pm at The Elysian ──
const DRY = process.argv.includes('--dry-run');
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_KEY;
const AUTH = { apikey: KEY, ...(KEY?.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}) };
const sb = async (p, init = {}) => {
    const r = await fetch(`${URL_}/rest/v1/${p}`, { ...init, headers: { ...AUTH, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers || {}) } });
    const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${p}: ${t.slice(0, 200)}`); return t ? JSON.parse(t) : null;
};
if (URL_ && KEY) {
    const [venue] = await sb('venues?select=id&name=eq.The%20Elysian');
    const name = 'Playspace: Free Weekly Clown Jam';
    const existing = await sb(`recurring_events?select=id&venue_id=eq.${venue.id}&event_name=eq.${encodeURIComponent(name)}`);
    if (existing.length) console.log('\nrecurring = Playspace (Mon 5–7pm) — already listed');
    else if (DRY) console.log('\nrecurring + Playspace (Mon 5–7pm, weekly) — would add');
    else {
        await sb('recurring_events', { method: 'POST', body: JSON.stringify({
            event_name: name, venue_id: venue.id, category: 'Comedy Night', day_of_week: 1,
            start_time: '17:00:00', end_time: '19:00:00', recurrence: 'weekly', status: 'approved',
            description: 'A free weekly clown jam in the Skunk Room at The Elysian: bring your bits, improvise to music, devise in groups.',
            metadata: { source: S },
        }) });
        console.log('\nrecurring + Playspace (Mon 5–7pm, weekly) — added');
    }
}
