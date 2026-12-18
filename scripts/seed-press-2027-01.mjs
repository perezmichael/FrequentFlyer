/**
 * Events pitched to FF by press (Girlie Action), starred as picks.
 *
 *   - Elephant Stone at Zebulon, Fri 1/29/2027, 7pm (KCRW presents, ASHA tour).
 *     Flyer is the band photo from the DICE listing.
 *   - Nicole J. Georges reads from her graphic novel The Ballad of X-Ray and
 *     Koko with Mariko Tamaki at Junior High, Sun 1/24/2027, 2pm (per
 *     nicolejgeorges.com/tour-dates). Flyer is the book cover from the pitch.
 *
 * Usage:
 *   node scripts/seed-press-2027-01.mjs --dry-run
 *   node scripts/seed-press-2027-01.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

runSeed({
    inbox: 'flyer-inbox/press-2027-01',
    source: 'press email (girlie action), hand-verified',
    venues: [{ name: 'Zebulon' }, { name: 'Junior High' }], // both exist
    events: [
        {
            name: 'Elephant Stone (KCRW presents) — ASHA Tour',
            date: '2027-01-29', start: '19:00', venue: 'Zebulon',
            vibe: 'Live Music', pick: true, score: 8, promoter: 'KCRW',
            performers: ['Elephant Stone'],
            flyer: 'elephant-stone-zebulon-2027-01-29.png',
            url: 'https://www.instagram.com/elephantstone/',
            description: 'Montreal psych-rock band Elephant Stone bring their West Coast tour for the new album ASHA to Zebulon, presented by KCRW. Ten releases in, Rishi Dhir and co. blend sitar and Indian classical music with hypnotic psych-pop.',
        },
        {
            name: 'Nicole J. Georges: The Ballad of X-Ray and Koko — Reading with Mariko Tamaki',
            date: '2027-01-24', start: '14:00', venue: 'Junior High',
            vibe: 'Book Launch', pick: true, score: 8,
            performers: ['Nicole J. Georges', 'Mariko Tamaki'],
            flyer: 'ballad-of-x-ray-and-koko-cover.webp',
            url: 'https://nicolejgeorges.com/tour-dates/',
            description: 'Award-winning cartoonist Nicole J. Georges reads from her new middle-grade graphic novel The Ballad of X-Ray and Koko (Holiday House), the story of a girl named X-Ray, her pet chicken and a life-changing queer crush, then talks with comic artist and graphic novelist Mariko Tamaki.',
        },
    ],
}).catch(err => { console.error(err); process.exit(1); });
