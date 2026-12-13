/**
 * Black Sage Christmas Jam — Sat 12/19/2026, a Peanuts-themed holiday house
 * show in Sun Valley. Submitted by the organizer over Instagram DM; details
 * from their flyer and Partiful. The address is printed on the public flyer.
 *
 * Usage:
 *   node scripts/seed-black-sage-2026-12-19.mjs --dry-run
 *   node scripts/seed-black-sage-2026-12-19.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

runSeed({
    inbox: 'flyer-inbox/dec-14-20',
    source: 'instagram dm + flyer, hand-verified (black sage)',
    venues: [{ name: 'Black Sage House Show, Sun Valley', neighborhood: 'Sun Valley', address: '11607 Tuxford St, Sun Valley, CA 91352' }],
    events: [{
        name: "It's a Black Sage Christmas Jam!", date: '2026-12-19', start: '19:00', end: '22:30',
        venue: 'Black Sage House Show, Sun Valley',
        vibe: 'Live Music', price: '$7 advance / $10 at the door', pick: true, score: 8,
        performers: ['Black Sage'], flyer: 'black-sage-christmas-jam.jpg',
        url: 'https://partiful.com/e/CvI3Z0WM6RGEgXZwgaRO',
        description: 'A Peanuts-themed holiday house show with local band Black Sage — free hot cocoa and holiday snacks, and a place to meet new friends. Doors 6pm, show 7pm. RSVP on Partiful.',
    }],
}).catch(err => { console.error(err); process.exit(1); });
