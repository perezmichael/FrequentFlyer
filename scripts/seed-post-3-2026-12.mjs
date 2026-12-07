/**
 * Post 3 (Mon 12/7 – Sun 12/13, 2026): the one event that wasn't already in
 * the database — this week's Milk Crate Mondays, from the promoter's own
 * Instagram post and flyer — added and stamped as a pick.
 *
 * Milk Crate is also a weekly recurring night at Melody Lounge; this one-off
 * row carries the week's guest DJs and flyer so it can be a carousel slide.
 * Same title convention as the October picks ("Milkcrate Mondays").
 *
 * The week's other picks were already listed by the scout or earlier seeds
 * and were starred directly (curation_level → ff_curated).
 *
 * Flyer: flyer-inbox/post-3-2026-12/ (gitignored).
 *
 * Usage:
 *   node scripts/seed-post-3-2026-12.mjs --dry-run
 *   node scripts/seed-post-3-2026-12.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

runSeed({
    inbox: 'flyer-inbox/post-3-2026-12',
    source: 'instagram flyer, hand-verified (post 3)',
    venues: [{ name: 'Melody Lounge' }], // exists (939 N Hill St)
    events: [
        {
            name: 'Milkcrate Mondays w/ Azul, Sloepoke & Product Unknown',
            date: '2026-12-07', start: '21:00', end: '02:00', venue: 'Melody Lounge',
            vibe: 'DJ Night', price: 'No cover', age: '21+', pick: true, score: 8, promoter: 'Milk Crate Mondays',
            performers: ['Azul', 'Sloepoke', 'Product Unknown', 'DP Sound'],
            flyer: 'milk-crate-mondays-2026-12-07.jpg',
            url: 'https://www.instagram.com/milkcratemondaysla/',
            description: 'All vinyl, all night, all vibes. Guests Azul, Sloepoke and Product Unknown join resident DP Sound (Bridges Crew). $10 Monday Mules, and a pop-up vinyl shop from Phersone and Classicks on Wax.',
        },
    ],
}).catch(err => { console.error(err); process.exit(1); });
