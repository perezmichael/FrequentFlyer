/**
 * Silverlake Hinge IRL Holiday Party, Sat 12/26/2026 at El Cid.
 *
 * A recurring singles party at El Cid (past editions: DICE/Discotech, 10pm;
 * organizers say it isn't affiliated with the Hinge app). No listing for this
 * date was found yet, so start time and price are left blank, not guessed.
 * Not starred: added to the site only.
 *
 * Usage:
 *   node scripts/seed-hinge-irl-el-cid-2026-12-26.mjs --dry-run
 *   node scripts/seed-hinge-irl-el-cid-2026-12-26.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

runSeed({
    inbox: 'flyer-inbox/dec-21-27',
    source: 'instagram flyer, hand-verified (christmas week)',
    venues: [{ name: 'El Cid' }], // exists
    events: [
        {
            name: 'Silverlake Hinge IRL Holiday Party',
            date: '2026-12-26', venue: 'El Cid',
            vibe: 'Dance Party', pick: false, score: 7,
            flyer: 'hinge-irl-holiday-el-cid-2026-12-26.jpg',
            description: 'The Silverlake Hinge IRL party goes holiday at El Cid: a singles night for meeting people in person instead of on the apps. Independent party, not affiliated with the Hinge app.',
        },
    ],
}).catch(err => { console.error(err); process.exit(1); });
