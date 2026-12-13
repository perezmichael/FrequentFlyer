/**
 * Seed Catch One's upcoming calendar (Dec 2026 – Feb 2027) by hand.
 *
 * Source: the event list on catch.one/events — a DICE widget that also links
 * out to Eventbrite, RiffPass, Fever, Eventim (See Tickets), Ticket Tailor and
 * Posh. The scout reaches the page, but on 2026-12-03 every free-tier Gemini
 * model answered 503, so nothing was extracted. Until that's fixed (a paid
 * key), this puts the listings up directly; the scout's same_event_name()
 * matches these titles when it does run, so it updates rather than duplicates.
 *
 * Details come from each event's own ticket page where it was readable
 * (Eventbrite's schema.org data, RiffPass, Fever, Eventim, Ticket Tailor) and
 * from the venue's list otherwise. Flyers are each ticket page's own event
 * image. DICE and Posh pages refused automated requests (403 / a tracking
 * redirect to DICE), so those 10 events have no flyer yet — add one by
 * dropping a file in flyer-inbox/catch-one-2026/ and re-running.
 *
 * Left out on purpose: "Mor ve Otesi" (Sat 12/5) appears on Catch One's list,
 * but its ticket page puts it at Don Quixote, 2811 E Olympic Blvd.
 *
 * Usage:
 *   node scripts/seed-catch-one-2026.mjs --dry-run
 *   node scripts/seed-catch-one-2026.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

const V = 'Catch One';
const VENUES = [{ name: V }]; // exists (4067 W Pico Blvd); nothing to fill

const EVENTS = [
    // ── December ──
    {
        name: 'Dirty Fest 2026', date: '2026-12-04', start: '17:00', end: '01:00', venue: V,
        vibe: 'Festival', price: '$38.20', age: 'All Ages', pick: false, score: 7, promoter: 'Dirty Mondays',
        flyer: 'dirtyfest.jpg', url: 'https://riffpass.com/event/40/dirty-fest-2026-los-angeles',
        description: 'Dirty Mondays’ all-ages fest: 5 stages and 30 artists across Catch One.',
    },
    {
        name: 'Reggaeton & Hip-Hop Party at Catch One', date: '2026-12-04', start: '22:00', end: '02:00', venue: V,
        vibe: 'Dance Party', price: 'Free', pick: false, score: 6,
        flyer: 'eb-2005741124697.jpg', url: 'https://www.eventbrite.com/e/2005741124697',
        description: 'Quiere Perreo Party’s free reggaeton and hip-hop night.', promoter: 'Quiere Perreo',
    },
    {
        name: "Catch 101: A 2000's Pop Party — Winter Formal Edition", date: '2026-12-04', start: '22:00', end: '02:00', venue: V,
        vibe: 'Dance Party', price: '$7.13', age: '18+', pick: false, score: 7,
        flyer: 'eb-2005716675569.jpg', url: 'https://www.eventbrite.com/e/2005716675569',
        description: 'The 2000s pop dance party, winter formal edition.',
    },
    {
        name: "An Idiot's Guide to Wine", date: '2026-12-05', start: '17:00', venue: V,
        vibe: 'Comedy', price: 'From $57.60', pick: false, score: 6, promoter: 'Fever',
        flyer: 'idiotswine.jpg', url: 'https://feverup.com/m/675828',
        description: 'Stand-up comedy and a wine tasting in one. Two sessions: 5pm and 7:30pm.',
    },
    {
        name: 'Midnight Glory presents HAYLA, Matt Suave, Jon London, BUCK/OFF', date: '2026-12-05', start: '21:00', end: '02:00', venue: V,
        vibe: 'DJ Night', price: '$44.99', pick: false, score: 7, promoter: 'Midnight Glory',
        performers: ['HAYLA', 'Matt Suave', 'Jon London', 'BUCK/OFF'], url: 'https://posh.vip/e/midnight-glory',
        description: 'Midnight Glory brings HAYLA, Matt Suave, Jon London and BUCK/OFF to Catch One.',
    },
    {
        name: 'Ravefurrest x Impact! Los Angeles', date: '2026-12-05', start: '21:00', venue: V,
        vibe: 'DJ Night', price: 'From $28.62', pick: false, score: 6,
        url: 'https://link.dice.fm/f3571ff41e73', description: 'Ravefurrest and Impact! team up for a rave at Catch One.',
    },
    {
        name: 'Reggaeton & Hip-Hop Party at Catch One', date: '2026-12-05', start: '22:00', end: '02:00', venue: V,
        vibe: 'Dance Party', price: 'Free', pick: false, score: 6,
        flyer: 'eb-2005741848863.jpg', url: 'https://www.eventbrite.com/e/2005741848863',
        description: 'Quiere Perreo Party’s free reggaeton and hip-hop night.', promoter: 'Quiere Perreo',
    },
    {
        name: 'WARFRAME x YAOI★ The Rave', date: '2026-12-11', start: '21:00', venue: V,
        vibe: 'DJ Night', price: 'From $17.50', pick: false, score: 6,
        url: 'https://link.dice.fm/g94532cd25c6', description: 'A Warframe-themed rave with YAOI★.',
    },
    {
        name: 'Bat-Haus', date: '2026-12-11', start: '22:00', end: '02:00', venue: V,
        vibe: 'Dance Party', price: '$7.13', pick: false, score: 7,
        flyer: 'eb-2005559730141.png', url: 'https://www.eventbrite.com/e/2005559730141',
        description: '80s goth, darkwave, industrial and more.',
    },
    {
        name: 'subculture: Bass Blizzard', date: '2026-12-12', start: '21:00', venue: V,
        vibe: 'DJ Night', price: 'From $19.06', age: '18+', pick: false, score: 7, promoter: 'subculture',
        url: 'https://link.dice.fm/s45a1dba349c', description: 'subculture’s winter bass night.',
    },
    {
        name: 'Queremos Reggaeton Party at Catch One', date: '2026-12-12', start: '22:00', end: '02:00', venue: V,
        vibe: 'Dance Party', price: 'Free', age: '18+', pick: false, score: 6, promoter: 'Queremos',
        flyer: 'eb-2004528031302.jpg', url: 'https://www.eventbrite.com/e/2004528031302',
        description: 'Queremos Reggaeton’s reggaeton, hip-hop and perreo party. Free, 18+.',
    },
    {
        name: 'Reggaeton & Hip-Hop Party at Catch One', date: '2026-12-12', start: '22:00', end: '02:00', venue: V,
        vibe: 'Dance Party', price: 'Free', pick: false, score: 6,
        flyer: 'eb-2005000106291.jpg', url: 'https://www.eventbrite.com/e/2005000106291',
        description: 'Quiere Perreo Party’s free reggaeton and hip-hop night.', promoter: 'Quiere Perreo',
    },
    {
        name: 'Das Bunker: History of Industrial', date: '2026-12-18', start: '21:00', venue: V,
        vibe: 'DJ Night', price: '$20', age: '21+', pick: false, score: 8, promoter: 'Das Bunker',
        performers: ['Assemblage 23', 'Dark Chisme', 'Anarchotech'],
        flyer: 'dasbunker.jpg', url: 'https://wl.eventim.us/event/das-bunker-history-of-industrial/708092',
        description: 'LA’s long-running industrial night traces the history of industrial, with Assemblage 23, Dark Chisme and Anarchotech.',
    },
    {
        name: 'Sorry For Party Rocking at Catch One', date: '2026-12-18', start: '21:30', venue: V,
        vibe: 'Dance Party', price: 'From Free', pick: false, score: 6,
        url: 'https://link.dice.fm/f0460ed50cf3', description: '2010–2015 pop and EDM all night long.',
    },
    {
        name: 'GALLAFEST', date: '2026-12-19', start: '18:30', venue: V,
        vibe: 'Live Music', price: '$13.65', pick: false, score: 6,
        url: 'https://link.dice.fm/Pfc6e448b6ee', description: 'GALLAFEST at Catch One.',
    },
    {
        name: 'Big Gay Party NYE: Spears vs. Summit', date: '2026-12-31', start: '21:00', end: '04:00', venue: V,
        vibe: 'Dance Party', price: 'From $17.85', pick: false, score: 7, promoter: 'Big Gay Party',
        flyer: 'eb-2004042564257.jpg', url: 'https://www.eventbrite.com/e/2004042564257',
        description: 'Dance into the new year with all your friends, 9pm to 4am.',
    },
    {
        name: "Queremos Reggaeton Party NYE 2027", date: '2026-12-31', start: '21:00', end: '02:00', venue: V,
        vibe: 'Dance Party', price: 'Free', pick: false, score: 6, promoter: 'Queremos',
        flyer: 'eb-2005064275222.jpg', url: 'https://www.eventbrite.com/e/2005064275222',
        description: 'Queremos Reggaeton’s New Year’s Eve: reggaeton, hip-hop, Latin hits and perreo all night.',
    },
    // ── January / February ──
    {
        name: 'Lil Gotit', date: '2027-01-09', start: '19:00', venue: V,
        vibe: 'Live Music', price: 'From $26.01', pick: false, score: 6, performers: ['Lil Gotit'],
        url: 'https://link.dice.fm/C3359a8bbb8a', description: 'Lil Gotit live at Catch One.',
    },
    {
        name: 'Sorry For Party Rocking at Catch One', date: '2027-01-09', start: '21:00', venue: V,
        vibe: 'Dance Party', price: 'From Free', pick: false, score: 6,
        url: 'https://link.dice.fm/jc95b77b00d7', description: '2010–2015 pop and EDM all night long.',
    },
    {
        name: "Promiscuous: A 2000's Club Bangers Throwback Party", date: '2027-01-15', start: '21:30', venue: V,
        vibe: 'Dance Party', price: 'From Free', pick: false, score: 6,
        url: 'https://link.dice.fm/T027d82ed09b', description: '2000s club bangers all night.',
    },
    {
        name: 'Pitbull Rave', date: '2027-01-15', start: '22:00', venue: V,
        vibe: 'Dance Party', price: '$15', pick: false, score: 6,
        flyer: 'pitbullrave.jpg', url: 'https://us.pitbullrave.com/events/pitbullraveus/2489295',
        description: 'A Pitbull tribute dance party in Jewel’s Room.',
    },
    {
        name: 'Satisfaction (EDM Throwbacks Party)', date: '2027-01-23', start: '21:30', venue: V,
        vibe: 'Dance Party', price: 'From Free', pick: false, score: 6,
        url: 'https://link.dice.fm/nf7d6cc102b5', description: 'EDM throwbacks all night.',
    },
    {
        name: 'Somna presents Pathways LA — Album Tour', date: '2027-02-06', start: '21:00', end: '02:00', venue: V,
        vibe: 'DJ Night', price: 'From $26.03', pick: false, score: 7, performers: ['Somna'],
        flyer: 'eb-2004612309380.jpg', url: 'https://www.eventbrite.com/e/2004612309380',
        description: 'Somna brings the Pathways album tour to Catch One.',
    },
];

runSeed({
    inbox: 'flyer-inbox/catch-one-2026',
    source: 'catch one site, hand-verified',
    venues: VENUES,
    events: EVENTS,
}).catch(err => { console.error(err); process.exit(1); });
