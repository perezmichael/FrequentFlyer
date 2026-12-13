/**
 * Seed Origin's upcoming calendar (Dec 2026 – Apr 2027) by hand, from the
 * venue's own Eventbrite listings.
 *
 * Origin (613 Imperial St, Arts District) is in the scout's venues.json, but
 * the scout couldn't read it: on 2026-12-03 every model on the free Gemini
 * tier answered 503 "high demand". Until that's fixed (a paid key), this puts
 * the listings up directly. When the scout does read Origin, it matches these
 * rows by title and date rather than duplicating them.
 *
 * Every field is copied from the event's schema.org data on Eventbrite:
 * times, the lowest ticket price (fees included), and the description.
 * Flyers are Eventbrite's own 1880px event images — 2:1 banners, which is the
 * format Eventbrite asks organizers to upload — saved to
 * flyer-inbox/origin-2026/ (gitignored).
 *
 * Partner-promoted nights (e.g. Soundwave's Guy J on 12/5) sell elsewhere
 * and aren't on Origin's Eventbrite page, so they're not here.
 *
 * Usage:
 *   node scripts/seed-origin-2026.mjs --dry-run
 *   node scripts/seed-origin-2026.mjs
 */

import { runSeed } from './lib/flyer-seed.mjs';

const VENUES = [
    { name: 'Origin' }, // exists (613 Imperial St); nothing to fill
];

const EVENTS = [
    {
        name: "Oliver Koletzki at Origin",
        date: '2026-12-11', start: '22:00', end: '03:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2026-12-11-oliver-koletzki.jpg', performers: ["Oliver Koletzki"],
        url: 'https://www.eventbrite.com/e/origin-presents-oliver-koletzki-tickets-2004052220138',
        description: "Catch Berlin-based DJ and producer Oliver Koletzki at ORIGIN in Los Angeles.",
    },
    {
        name: "Sabo + Apache at Origin",
        date: '2026-12-12', start: '22:00', end: '03:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2026-12-12-sabo-apache.jpg', performers: ["Sabo", "Apache"],
        url: 'https://www.eventbrite.com/e/origin-presents-sabo-apache-tickets-2005055289345',
        description: "Sabo and Apache bring a night of deep rhythms, warm percussion, and global sounds to the LA Arts District.",
    },
    {
        name: "Eelke Kleijn (LIVE) at Origin",
        date: '2026-12-18', start: '21:00', end: '03:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2026-12-18-eelke-kleijn-live.jpg', performers: ["Eelke Kleijn"],
        url: 'https://www.eventbrite.com/e/origin-presents-eelke-kleijn-live-tickets-2001029690671',
        description: "Join Eelke Kleijn for a night of progressive and melodic grooves.",
    },
    {
        name: "Breakbot & Irfane at Origin",
        date: '2027-01-01', start: '22:00', end: '02:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2027-01-01-breakbot-irfane.jpg', performers: ["Breakbot", "Irfane"],
        url: 'https://www.eventbrite.com/e/origin-presents-breakbot-irfane-tickets-2004051824956',
        description: "Join Breakbot & Irfane for disco, funk and house in the Arts District.",
    },
    {
        name: "HotLap at Origin",
        date: '2027-01-15', start: '22:00', end: '03:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2027-01-15-hotlap.jpg', performers: ["HotLap"],
        url: 'https://www.eventbrite.com/e/origin-presents-hotlap-tickets-2005489142010',
        description: "Join HotLap for a blend of Afrohouse, minimal, melodic house, and techno in the LA Arts District.",
    },
    {
        name: "Reborn Project with Armen Miran & Hraach at Origin",
        date: '2027-01-16', start: '22:00', end: '03:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2027-01-16-reborn-project-with-armen-miran-hraach.jpg', performers: ["Armen Miran", "Hraach"],
        url: 'https://www.eventbrite.com/e/origin-presents-reborn-project-with-armen-miran-hraach-tickets-2005489436892',
        description: "Join Reborn Project for a night of deep and organic house in the LA Arts District.",
    },
    {
        name: "Yung Bae at Origin",
        date: '2027-01-22', start: '22:00', end: '02:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $29.48', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2027-01-22-yung-bae.jpg', performers: ["Yung Bae"],
        url: 'https://www.eventbrite.com/e/origin-presents-yung-bae-tickets-2002311837607',
        description: "Yung Bae brings the disco, funk and city pop to ORIGIN Los Angeles.",
    },
    {
        name: "Colyn at Origin",
        date: '2027-01-30', start: '22:00', end: '03:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2027-01-30-colyn.jpg', performers: ["Colyn"],
        url: 'https://www.eventbrite.com/e/origin-presents-colyn-tickets-2005431916848',
        description: "Dutch selector Colyn brings his melodic, cinematic sound to the LA Arts District.",
    },
    {
        name: "Mathew Jonson & Recondite at Origin",
        date: '2027-02-13', start: '22:00', end: '03:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2027-02-13-mathew-jonson-recondite.jpg', performers: ["Mathew Jonson", "Recondite"],
        url: 'https://www.eventbrite.com/e/origin-presents-mathew-jonson-recondite-tickets-2005490248319',
        description: "Mathew Jonson and Recondite bring analog-driven, melancholic techno to the LA Arts District.",
    },
    {
        name: "NTO at Origin",
        date: '2027-03-20', start: '22:00', end: '02:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2027-03-20-nto.jpg', performers: ["NTO"],
        url: 'https://www.eventbrite.com/e/origin-presents-nto-tickets-2004832782822',
        description: "Join NTO for deep basses and lysergic harmonies in the Arts District.",
    },
    {
        name: "Marsh at Origin",
        date: '2027-04-03', start: '18:00', end: '23:00', venue: 'Origin',
        vibe: 'DJ Night', price: 'From $35.37', pick: false, score: 7, promoter: 'ORIGIN',
        flyer: '2027-04-03-marsh.jpg', performers: ["Marsh"],
        url: 'https://www.eventbrite.com/e/origin-presents-marsh-tickets-2004934902264',
        description: "Join Marsh for his Home album tour in the LA Arts District.",
    },
];

runSeed({
    inbox: 'flyer-inbox/origin-2026',
    source: 'origin eventbrite, hand-verified',
    venues: VENUES,
    events: EVENTS,
}).catch(err => { console.error(err); process.exit(1); });
