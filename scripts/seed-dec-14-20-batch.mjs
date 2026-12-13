/**
 * Dec 14–20 batch — Instagram flyers for the Post 4 week, venues checked by
 * hand. Not starred; Post 4 picks are chosen separately.
 *
 * Left out on purpose:
 *   - "Holiday Market, Dec 20, hot drinks by Poison Heart": no venue on the
 *     flyer, and the only Poison Heart bar is in Philadelphia.
 *   - "Swap, Don't Shop" (The Mom Walk Co. Silverlake, 12/14 9:45am): no
 *     address; RSVP link lives in their bio.
 *
 * Usage:
 *   node scripts/seed-dec-14-20-batch.mjs --dry-run
 *   node scripts/seed-dec-14-20-batch.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

runSeed({
    inbox: 'flyer-inbox/dec-14-20',
    source: 'instagram flyers, hand-verified (dec 14-20 batch)',
    venues: [
        { name: 'UCB Theatre' },
        { name: 'Blue Note Los Angeles' },
        { name: 'Junior High' },
        { name: 'Benny Boy Brewing' },
        { name: "Little Dom's", neighborhood: 'Los Feliz', address: '2128 Hillhurst Ave, Los Angeles, CA 90027' },
        { name: 'Neat', neighborhood: 'West LA', address: '11780 W Pico Blvd, Los Angeles, CA 90064', url: 'https://neat.la' },
        { name: 'PourYou', neighborhood: 'Covina', address: '670 Shoppers Ln, Covina, CA 91723' },
        { name: 'Pasadena Community Job Center', neighborhood: 'Pasadena', address: '500 N Lake Ave, Pasadena, CA 91101' },
        { name: "Uncle Paulie's (3rd St)", neighborhood: 'Beverly Grove', address: '8053 W 3rd St, Los Angeles, CA 90048' },
        { name: 'Cactus Store (C.S. Studio)', neighborhood: 'Glassell Park', address: '3209 Fletcher Dr, Los Angeles, CA 90065' },
    ],
    events: [
        {
            name: 'ASSSSCAT', date: '2026-12-14', start: '20:30', venue: 'UCB Theatre',
            vibe: 'Improv & Comedy', pick: false, score: 8, flyer: 'asssscat-ucb-12-14.jpg',
            description: "UCB's long-running flagship improv show — a mystery guest monologist tells true stories and the cast spins scenes out of them.",
        },
        {
            name: 'Monday Night Supper: Ugly Sweater Contest', date: '2026-12-14', start: '17:00', end: '22:00', venue: "Little Dom's",
            vibe: 'Food & Drink', pick: false, score: 7, flyer: 'little-doms-ugly-sweater-supper.jpg',
            description: "Wear your ugliest holiday sweater to Monday night supper at Little Dom's and they'll pick a winner.",
        },
        {
            name: 'Black Nile feat. Annahstasia Enuke', date: '2026-12-16', start: '19:00', venue: 'Blue Note Los Angeles',
            vibe: 'Live Music', pick: false, score: 9, flyer: 'black-nile-blue-note.jpg',
            performers: ['Black Nile', 'Annahstasia Enuke', 'Aaron Shaw', 'Lawrence Shaw', 'Brian Hargrove', 'Justin Brown', 'Carlos Niño'],
            description: 'One night only: brothers Aaron and Lawrence Shaw perform as Black Nile, with special guest Annahstasia Enuke and Brian Hargrove, Justin Brown and Carlos Niño. Live jazz, two sets — 7pm and 9:30pm.',
        },
        {
            name: 'Altar Making: Setting Intentions for the New Year', date: '2026-12-17', start: '18:00', end: '21:00', venue: 'Junior High',
            vibe: 'Workshop', pick: false, score: 7, price: '$35 (accessible pricing available)', age: '16+',
            promoter: 'Clay Date', flyer: 'altar-making-junior-high.jpg', url: 'https://juniorhighla.com/calendar',
            description: 'Clay Date at Junior High hosts an altar-making workshop for setting intentions for the new year.',
        },
        {
            name: 'Holiday Wine + Jazz', date: '2026-12-17', start: '20:00', venue: 'Neat',
            vibe: 'Live Music', pick: false, score: 7, performers: ['Teddy Bang Trio'], promoter: 'Venice Beach Wine Club',
            flyer: 'holiday-wine-jazz-neat.jpg',
            description: 'Venice Beach Wine Club x neat. — holiday wine with live jazz from the Teddy Bang Trio.',
        },
        {
            name: 'Los Jornaleros del Norte: "Trabaja, Lucha y Canta" Concert & Album Release', date: '2026-12-18', start: '17:00',
            venue: 'Pasadena Community Job Center',
            vibe: 'Live Music', pick: false, score: 7, performers: ['Los Jornaleros del Norte'], promoter: 'NDLON',
            flyer: 'jornaleros-trabaja-lucha-canta.jpg',
            description: 'The day-laborer band Los Jornaleros del Norte celebrates their new album "Trabaja, Lucha y Canta" with a concert, presented with NDLON. Solo el pueblo salva al pueblo.',
        },
        {
            name: 'PourYou Winter Market', date: '2026-12-19', start: '10:00', end: '14:00', venue: 'PourYou',
            vibe: 'Market', pick: false, score: 6, flyer: 'pouryou-winter-market.jpg',
            description: 'Unique gifts, carolers, sweets, pet goodies, records, vintage and more.',
        },
        {
            name: "Uncle Paulie's 2nd Annual Toy Run", date: '2026-12-19', venue: "Uncle Paulie's (3rd St)",
            vibe: 'Community', pick: false, score: 7, promoter: 'Sean B & Powerplant', flyer: 'uncle-paulies-toy-run.jpg',
            description: "Uncle Paulie's second annual toy run on Third Street, benefiting Children's Hospital Los Angeles — Santa, food, music and drinks. Hosted by Sean B & Powerplant. Time TBA.",
        },
        {
            name: 'Cactus Store Holiday Parking Lot Sale', date: '2026-12-19', start: '11:00', end: '16:00', venue: 'Cactus Store (C.S. Studio)',
            vibe: 'Market', pick: false, score: 8, flyer: 'cactus-store-parking-lot-sale.jpg',
            description: "Cactus Store's annual holiday parking lot sale — plants, pots, soils and sundries, a clothing sale, and Palestinian grill by @lalph_rauren.",
        },
        {
            name: 'Pokemon Night', date: '2026-12-20', start: '17:00', venue: 'Benny Boy Brewing',
            vibe: 'Community', pick: false, score: 7, performers: ['DJ Wee Jay'], flyer: 'pokemon-night-benny-boy.jpg',
            description: 'Pokémon night at the Cider House: card trading market and DJ Wee Jay from 5pm, trivia at 6pm, prizes for winners.',
        },
    ],
}).catch(err => { console.error(err); process.exit(1); });
