/**
 * Jiji's Jazz Club Winter Formal Showcase — two nights at The Regent
 * (Tue 12/15 and Tue 12/22/2026). Replaces the Regent logo banner the
 * scout pulled from Ticketmaster with the real poster, which covers both
 * nights. Run with --replace-flyers; the flyer is then editor-locked.
 *
 * Usage:
 *   node scripts/seed-jijis-winter-formal-2026.mjs --dry-run --replace-flyers
 *   node scripts/seed-jijis-winter-formal-2026.mjs --replace-flyers
 */

import { runSeed } from './lib/flyer-seed.mjs';

const lineup = 'Players include Stéphane Clémente, Nicolaus Gelin, Devin Daniels, Mailo Rakotonanahary, Elisee Ngbo, Mwanzi Harriot, Emma Dayhuff, Sam Frank, Joan Huffer, Owen Miller, Taylor McNamara, Naomi Yin, Mike Isacs, Wendell Phipps, Isaac Green, Dalton Mumphrey and Don Brown.';

runSeed({
    inbox: 'flyer-inbox/dec-14-20',
    source: 'instagram flyer, hand-verified (jijis jazz club)',
    venues: [{ name: 'The Regent Theater' }], // exists (448 S Main St)
    events: [
        {
            name: "Jiji's Jazz Club Winter Formal Showcase, Night One ft. Ressonance", date: '2026-12-15', start: '19:30',
            venue: 'The Regent Theater', vibe: 'Live Music', pick: true, score: 8, age: 'All ages',
            promoter: "Jiji's Jazz Club", performers: ['Ressonance'], flyer: 'jijis-winter-formal-2026.jpg',
            url: 'https://jijisjazzco.com',
            description: `Night one of Jiji's Jazz Club's Winter Formal Showcase: Ressonance, current and former members of the Herbie Hancock Institute of Jazz Performance at UCLA. Doors 6pm. ${lineup}`,
        },
        {
            name: "Jiji's Jazz Club Winter Formal Showcase, Night Two ft. Starmaker & The Don Brown Collective", date: '2026-12-22', start: '19:30',
            venue: 'The Regent Theater', vibe: 'Live Music', pick: false, score: 8, age: 'All ages',
            promoter: "Jiji's Jazz Club", performers: ['Starmaker', 'The Don Brown Collective'], flyer: 'jijis-winter-formal-2026.jpg',
            url: 'https://jijisjazzco.com',
            description: `Night two of Jiji's Jazz Club's Winter Formal Showcase: Starmaker and The Don Brown Collective. ${lineup}`,
        },
    ],
}).catch(err => { console.error(err); process.exit(1); });
