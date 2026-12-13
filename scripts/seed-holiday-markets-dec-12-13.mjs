/**
 * Holiday markets for the weekend of Sat 12/12 – Sun 12/13, 2026, from
 * Instagram flyers — the holiday-market post. All stamped as picks.
 * Two-day markets get one row per day, same flyer.
 *
 * Clark Street Diner's address isn't on the Yes Diva flyer; it's from the
 * diner's own listings.
 *
 * Usage:
 *   node scripts/seed-holiday-markets-dec-12-13.mjs --dry-run
 *   node scripts/seed-holiday-markets-dec-12-13.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

const VENUES = [
    { name: 'York Manor' },
    { name: '1055 E Walnut St, Pasadena' },
    { name: 'Clark Street Diner', neighborhood: 'Hollywood', address: '6145 Franklin Ave, Los Angeles, CA 90028' },
    { name: 'A Good Used Book', neighborhood: 'Historic Filipinotown', address: '307 Glendale Blvd, Los Angeles, CA 90026' },
    { name: 'Lore Leimert Park', neighborhood: 'Leimert Park', address: '4334 Degnan Blvd, Los Angeles, CA 90008' },
    { name: 'Millersroom', neighborhood: 'East Hollywood', address: '4567 Santa Monica Blvd, Los Angeles, CA 90029' },
];

const both = (ev) => ['2026-12-12', '2026-12-13'].map(date => ({ ...ev, date }));

const EVENTS = [
    {
        name: 'Yes Diva Holiday Market', date: '2026-12-13', start: '16:00', end: '20:00', venue: 'Clark Street Diner',
        vibe: 'Market', pick: true, score: 8, flyer: 'yes-diva-clark-street.jpg',
        description: 'One-of-a-kind handmade and vintage pieces — shop while you sip a milkshake at Clark Street Diner.',
    },
    {
        name: 'Holiday Weekend Market at A Good Used Book', date: '2026-12-12', start: '12:00', end: '16:00', venue: 'A Good Used Book',
        vibe: 'Market', pick: true, score: 8, flyer: 'good-used-book-holiday.jpg',
        description: 'Used and new books plus Saturday’s vendors: Tita’s lumpia and turon, Salted Cow Hawaiian baked goods, Korean American Cooking Comics, One True Vintage, Eloise’s Egg flowers and wreaths, Gerin del Carmen ceramics, Rebecca Holopter pet portraits and Namisanti perfumes. Live holiday music by Switched-On Xmas.',
    },
    {
        name: 'Holiday Weekend Market at A Good Used Book', date: '2026-12-13', start: '12:00', end: '16:00', venue: 'A Good Used Book',
        vibe: 'Market', pick: true, score: 8, flyer: 'good-used-book-holiday.jpg',
        description: 'Used and new books plus Sunday’s vendors: sol y sol pastries, Roobee’s Closet, Chula Co silver jewelry, Matcha & Flow, Grumpy Chocolatier, Beached Lemon Soaps, Jr. Market retro Japanese electronics and Mind to Light glassware. Live holiday music by Switched-On Xmas.',
    },
    {
        name: 'York Manor Market', date: '2026-12-13', start: '10:00', end: '16:00', venue: 'York Manor',
        vibe: 'Market', pick: true, score: 8, flyer: 'york-manor-dec-13.jpg',
        description: '50+ vendors across clothing, jewelry, ceramics, plants and home goods, plus Littleday Coffee, a photobooth, tattoos by Mihe Studio and cat adoption with NELA Cats.',
    },
    {
        name: 'Holiday Market at Lore Leimert Park', date: '2026-12-13', start: '12:00', end: '17:00', venue: 'Lore Leimert Park',
        vibe: 'Market', pick: true, score: 8, promoter: 'Lore', flyer: 'lore-holiday-market.jpg',
        description: 'Lore’s holiday market in Leimert Park Village.',
    },
    ...both({
        name: 'Millersroom Holiday Market', start: '11:00', end: '18:00', venue: 'Millersroom',
        vibe: 'Market', pick: true, score: 8, flyer: 'millersroom-holiday.jpg',
        description: 'Womenswear, denim, leather, suiting, coats, jackets, home goods and books — with refreshments and music. Sat and Sun.',
    }),
    ...both({
        name: 'Sip & Sleigh: Toy Drive & Holiday Pop-Up', venue: '1055 E Walnut St, Pasadena',
        vibe: 'Market', pick: true, score: 7, promoter: 'Bella Doña × Rio World', flyer: 'sip-and-sleigh.jpg',
        description: 'A toy drive and holiday pop-up: ugly sweater contest, bookmark bar, flash tattoos, DJs, vendors, custom planners and an artist signing. Bites by Trophies Burger Club, sips by Iced Above. Sat and Sun.',
    }),
];

runSeed({
    inbox: 'flyer-inbox/dec-7-13-batch',
    source: 'instagram flyer, hand-verified (holiday markets dec 12-13)',
    venues: VENUES,
    events: EVENTS,
}).catch(err => { console.error(err); process.exit(1); });
