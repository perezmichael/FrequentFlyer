/**
 * The Siren Who Stole Xmas / Hold Tight, Sat 12/19/2026 at The Mermaid
 * (Little Tokyo). A DP Sound / Bridges Crew ugly-sweater night, starred as a
 * pick for the weekend post. Also adds The Mermaid as a venue.
 *
 * The flyer is cropped from an Instagram screenshot and still carries some
 * app overlays. Swap in a clean save with --replace-flyers when there is one.
 *
 * Usage:
 *   node scripts/seed-mermaid-2026-12-19.mjs --dry-run
 *   node scripts/seed-mermaid-2026-12-19.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

runSeed({
    inbox: 'flyer-inbox/dec-14-20',
    source: 'instagram flyer, hand-verified (weekend post)',
    venues: [
        {
            name: 'The Mermaid',
            neighborhood: 'Little Tokyo',
            address: '428 E 2nd St, Los Angeles, CA 90012',
            url: 'https://themermaidla.com',
        },
    ],
    events: [
        {
            name: 'The Siren Who Stole Xmas: Hold Tight Ugly Sweater Party',
            date: '2026-12-19', start: '20:00', end: '01:00', venue: 'The Mermaid',
            vibe: 'DJ Night', price: 'No cover', pick: true, score: 8, promoter: 'DP Sound / Bridges Crew',
            performers: ['Joelskee', 'Soulcab', 'Phersone', 'Sanchez'],
            flyer: 'mermaid-siren-hold-tight-2026-12-19.jpg',
            url: 'https://www.instagram.com/dpsound_bridgescrew/',
            description: 'DP Sound / Bridges Crew present Hold Tight, an ugly sweater party at The Mermaid tiki bar in Little Tokyo. An eclectic night of genres past and present with residents Joelskee, Soulcab, Phersone and Sanchez. 8pm–1am, no cover.',
        },
    ],
}).catch(err => { console.error(err); process.exit(1); });
