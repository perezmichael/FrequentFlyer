/**
 * Seven more Christmas week flyers found on Instagram (12/21–12/26/2026),
 * all starred for the "Meet your Xmas boo" post.
 *
 * New venues, checked against listings:
 * - Real Charmer: 864 N Virgil Ave, the old Bolita space (Time Out).
 * - The Short Stop: 1455 W Sunset Blvd, Echo Park.
 * - Monty Bar: 1222 W 7th St, Westlake.
 * - Riot House: the restaurant and bar at the Andaz, 8401 Sunset Blvd, WeHo.
 *   The flyer only says "The Riot House". A Mood listing ties La Crema's
 *   12/26 date to the Andaz.
 * - L.A. Grocery & Cafe: 5059 Melrose Ave.
 * - The Melrose House: 4216 Melrose Ave. The Ambiente Central flyer gives only
 *   the address. Listings put The Melrose House, an event space with DJs,
 *   there; Bestie Lounge also claims the address.
 * The Airliner already exists.
 *
 * La Crema's flyer says "6PM - 12PM", which is a typo for midnight.
 *
 * Usage:
 *   node scripts/seed-xmas-week-ig-2026-12-21.mjs --dry-run
 *   node scripts/seed-xmas-week-ig-2026-12-21.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

runSeed({
    inbox: 'flyer-inbox/dec-21-27',
    source: 'instagram flyer, hand-verified (christmas week)',
    venues: [
        { name: 'Real Charmer', neighborhood: 'East Hollywood', address: '864 N Virgil Ave, Los Angeles, CA 90029' },
        { name: 'The Short Stop', neighborhood: 'Echo Park', address: '1455 W Sunset Blvd, Los Angeles, CA 90026' },
        { name: 'Monty Bar', neighborhood: 'Westlake', address: '1222 W 7th St, Los Angeles, CA 90017', url: 'https://montybar.com' },
        { name: 'Riot House', neighborhood: 'West Hollywood', address: '8401 Sunset Blvd, West Hollywood, CA 90069' },
        { name: 'L.A. Grocery & Cafe', neighborhood: 'Larchmont', address: '5059 Melrose Ave, Los Angeles, CA 90038' },
        { name: 'The Melrose House', neighborhood: 'East Hollywood', address: '4216 Melrose Ave, Los Angeles, CA 90029' },
        { name: 'The Airliner' }, // exists
    ],
    events: [
        {
            name: 'Motown on Mondays LA: Soul Train Christmas Party',
            date: '2026-12-21', start: '21:00', end: '02:00', venue: 'The Short Stop',
            vibe: 'DJ Night', price: 'No cover', age: '21+', pick: true, score: 8,
            performers: ['Monalisa', 'DJ Jedi', 'Ervin Arana', 'Soul Train Dancers Alumni'],
            flyer: 'motown-on-mondays-2026-12-21.webp',
            description: 'Motown on Mondays throws a Soul Train Christmas party at The Short Stop: Monalisa, DJ Jedi and Ervin Arana on the decks, with Soul Train Dancers alumni on the floor. 9pm–2am, 21+, no cover.',
        },
        {
            name: 'A Culinary Holiday Market at L.A. Grocery & Cafe',
            date: '2026-12-22', start: '15:00', end: '20:00', venue: 'L.A. Grocery & Cafe',
            vibe: 'Market', pick: true, score: 7,
            flyer: 'la-grocery-holiday-market-2026-12-22.webp',
            description: 'L.A. Grocery & Cafe hosts a food-lovers holiday market: Yamabushi Farms mushrooms, a Cream Co. Meats pop-up butcher shop, Bunny Mollusk California seaweed butter, fresh local fish from Little Fish Market, plus ceramics and more. 3–8pm.',
        },
        {
            name: 'Real Charmer Christmas Party',
            date: '2026-12-24', start: '20:00', venue: 'Real Charmer',
            vibe: 'DJ Night', pick: true, score: 7,
            performers: ['DJ Zachary Schellhase'],
            flyer: 'real-charmer-christmas-2026-12-24.jpg',
            description: 'Christmas Eve party at Real Charmer, the moody red-lit cocktail bar in Virgil Village, with DJ Zachary Schellhase. Sponsored by Skyduster Beer. Starts 8pm.',
        },
        {
            name: 'Reflections',
            date: '2026-12-26', start: '20:00', venue: 'The Airliner',
            vibe: 'DJ Night', price: 'Free (RSVP)', age: '21+', pick: true, score: 7,
            performers: ['Abbylicious', 'Adult Hits', 'Big Sam', 'Evade Robots', 'Force Placement', 'Glo Phase', 'Jeremy Groove', 'Landopolo', 'Lupe', '$coe'],
            flyer: 'reflections-airliner-2026-12-26.jpg',
            description: 'Reflections takes over The Airliner with ten DJs (Abbylicious, Adult Hits, Big Sam, Evade Robots, Force Placement, Glo Phase, Jeremy Groove, Landopolo, Lupe, $coe) plus residents. 8pm to close, free with RSVP, 21+.',
        },
        {
            name: 'La Crema Social Club: Salsa Christmas Edition',
            date: '2026-12-26', start: '18:00', end: '00:00', venue: 'Riot House',
            vibe: 'Dance Party', price: '$25', pick: true, score: 7,
            performers: ['Jasmine Flores'],
            flyer: 'la-crema-social-club-2026-12-26.jpg',
            description: 'La Crema Social Club does a Christmas edition at Riot House: salsa, bachata and reggaeton, with salsa instructor Jasmine Flores. 6pm–midnight, $25 cover.',
        },
        {
            name: 'Society: Dark Disco Christmas',
            date: '2026-12-26', start: '21:00', end: '02:00', venue: 'Monty Bar',
            vibe: 'DJ Night', price: 'No cover', age: '21+', pick: true, score: 8,
            performers: ['Esli', 'Jonas', 'Lovestreams', 'Sheldon Chow'],
            flyer: 'society-monty-bar-2026-12-26.jpg',
            description: 'Society at Monty Bar: dark disco, EBM, italo and obscure \'80s synth from Esli, Jonas, Lovestreams and Sheldon Chow. 9pm–2am, 21+, no cover.',
        },
        {
            name: 'Ambiente Central with Raspe Gagoman en Vivo',
            date: '2026-12-26', start: '21:00', end: '02:00', venue: 'The Melrose House',
            vibe: 'Dance Party', pick: true, score: 7,
            performers: ['Raspe Gagoman', 'Henrry RZA', 'Koncierto', 'Giselle Peppers', 'DJ Rico 100', 'Roy Da Drumma', 'Downa'],
            flyer: 'ambiente-central-2026-12-26.jpg',
            description: 'Ambiente Central, a Central American party with Raspe Gagoman live and sounds by Henrry RZA, Koncierto, Giselle Peppers, DJ Rico 100 and Roy Da Drumma with Downa. Baleadas and pupusas on the menu; proceeds support AFJA youth sports programs in Central America. 9pm–2am at 4216 Melrose Ave.',
        },
    ],
}).catch(err => { console.error(err); process.exit(1); });
