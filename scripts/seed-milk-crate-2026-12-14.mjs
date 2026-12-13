/**
 * Milkcrate Mondays, Mon 12/14/2026 at Melody Lounge — this week's flyer,
 * starred for Post 4 (weeknights).
 *
 * Usage:
 *   node scripts/seed-milk-crate-2026-12-14.mjs --dry-run
 *   node scripts/seed-milk-crate-2026-12-14.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

runSeed({
    inbox: 'flyer-inbox/dec-14-20',
    source: 'instagram flyer, hand-verified (post 4)',
    venues: [{ name: 'Melody Lounge' }], // exists (939 N Hill St)
    events: [
        {
            name: 'Milkcrate Mondays w/ DJ Yamix, Roy Ceballos & Audio Tron',
            date: '2026-12-14', start: '21:00', end: '02:00', venue: 'Melody Lounge',
            vibe: 'DJ Night', price: 'No cover', age: '21+', pick: true, score: 8, promoter: 'Milk Crate Mondays',
            performers: ['DJ Yamix', 'Roy Ceballos', 'Audio Tron'],
            flyer: 'milk-crate-mondays-2026-12-14.jpg',
            url: 'https://www.instagram.com/milkcratemondaysla/',
            description: 'All vinyl, all night, all vibes. Guests DJ Yamix, Roy Ceballos and Audio Tron at Melody Lounge in Chinatown. 9pm–2am, no cover.',
        },
    ],
}).catch(err => { console.error(err); process.exit(1); });
