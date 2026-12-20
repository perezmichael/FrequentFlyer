/**
 * Flyers sent in for Christmas week and NYE, starred as picks.
 *
 *   - Milkcrate Mondays, Mon 12/21: ugly sweater night at Melody Lounge.
 *     Flyer sent to FF directly by the resident DJ.
 *   - Coyote (How Coyote Stole Christmas), Mon 12/21, The Regent.
 *   - Gothicumbia NYE, Thu 12/31, The Regent.
 *   - Electric Feels: Indie Sleaze Prom NYE, Thu 12/31, The Echo.
 * The last three were scraped from Ticketmaster with no flyer; titles are
 * kept exactly so this updates those rows instead of adding duplicates.
 *
 * Usage:
 *   node scripts/seed-dec-21-31-flyers.mjs --dry-run
 *   node scripts/seed-dec-21-31-flyers.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

runSeed({
    inbox: 'flyer-inbox/dec-21-27',
    source: 'instagram flyer, hand-verified (christmas week + nye)',
    venues: [{ name: 'Melody Lounge' }, { name: 'The Regent Theater' }, { name: 'The Echo' }], // all exist
    events: [
        {
            name: 'Milkcrate Mondays Ugly Sweater Party w/ Messa Moves, Smoke1 & Papixhulo',
            date: '2026-12-21', start: '21:00', end: '02:00', venue: 'Melody Lounge',
            vibe: 'DJ Night', price: 'No cover', age: '21+', pick: true, score: 8, promoter: 'Milk Crate Mondays',
            performers: ['Messa Moves', 'Smoke1', 'Papixhulo'],
            flyer: 'milkcrate-mondays-2026-12-21.webp',
            url: 'https://www.instagram.com/milkcratemondaysla/',
            description: 'All vinyl, all night, all vibes. Milkcrate Mondays goes ugly sweater for the holidays at Melody Lounge in Chinatown, with guest Messa Moves and live sets from Smoke1 and Papixhulo. 9pm–2am, no cover.',
        },
        {
            name: 'Coyote w/Special Guests: Xzibit, BReal, Sick Jacken, Sirrealist, YeloHill & More',
            date: '2026-12-21', start: '20:00', venue: 'The Regent Theater',
            vibe: 'Concert', pick: true, score: 8, promoter: 'The WestSide Company',
            performers: ['Coyote', 'Xzibit', 'B-Real', 'Sick Jacken', 'Sirrealist', 'YeloHill', 'Safe Haven', 'UsVsThem', 'Montega', 'Rocksamson'],
            flyer: 'how-coyote-stole-christmas-2026-12-21.webp',
            url: 'https://www.ticketmaster.com/coyote-wspecial-guestsbrealsick-jacken-sirrealistyelohill-more-los-angeles-california-12-21-2026/event/0900655B8ED6547B',
            description: 'How Coyote Stole Christmas: Coyote live at The Regent with special guests Xzibit, B-Real and Sick Jacken, featuring Sirrealist, YeloHill, Safe Haven, UsVsThem and Montega, with sounds by Rocksamson.',
        },
        {
            name: 'Gothicumbia',
            date: '2026-12-31', start: '21:00', venue: 'The Regent Theater',
            vibe: 'Club Night', pick: true, score: 9, promoter: 'LosgothsCo.',
            performers: ['Pump Police', 'Sizzle', 'Hellfairy'],
            flyer: 'gothicumbia-nye-2026.webp',
            url: 'https://www.ticketmaster.com/gothicumbia-los-angeles-california-12-31-2026/event/09006584D67C2AAB',
            description: 'LosgothsCo. presents Gothicumbia NYE 2027 at The Regent: goth, cumbia, post-punk, rock en español and dark wave with DJs Pump Police, Sizzle and Hellfairy, and a midnight balloon bloodbath.',
        },
        {
            name: 'Electric Feels: Indie Sleaze Prom: NYE 2027',
            date: '2026-12-31', venue: 'The Echo',
            vibe: 'Nightlife', pick: true, score: 8, promoter: 'Electric Feels',
            flyer: 'electric-feels-nye-2026.webp',
            url: 'https://www.ticketmaster.com/electric-feels-indie-sleaze-prom-nye-los-angeles-california-12-31-2026/event/0900658218CFBAFA?preferredOfferProvider=LN',
            description: 'Electric Feels, the indie rock and indie dance party, throws an Indie Sleaze Prom for New Year\'s Eve at The Echo.',
        },
    ],
}).catch(err => { console.error(err); process.exit(1); });
