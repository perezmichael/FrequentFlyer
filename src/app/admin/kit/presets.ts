/**
 * Post types for the carousel kit.
 *
 * Each preset is one kind of Instagram post: a date window, an optional filter
 * on what belongs in it, the cover's default copy and the caption's framing.
 * Picking "Free this week" used to mean opening the 7-day window and hunting
 * through 90 events for the ones whose price said free; now it's one click.
 *
 * Shared by the server page (which needs the window to query) and the client
 * (which filters and writes the caption), so nothing in here touches the DOM.
 */

export type PresetKey =
    | 'weeknights' | 'weekend' | 'week'
    | 'free' | 'comedy' | 'music' | 'nightlife' | 'markets';

type WindowKind = 'weeknights' | 'weekend' | 'week';

/** The fields a preset filter can look at. */
export interface PresetEvent {
    title: string;
    vibe: string | null;
    price: string | null;
}

export interface Preset {
    key: PresetKey;
    label: string;
    window: WindowKind;
    /** Leave out to take everything in the window. */
    match?: (e: PresetEvent) => boolean;
    headline: string;
    teaser: string;
    /** First caption line. {n} becomes the number of slides. */
    intro: string;
    outro: string;
    hashtags: string[];
}

const BASE_TAGS = ['#losangeles', '#laevents', '#thingstodoinla'];
const OWN_TAG = '#frequentflyerla';

/**
 * Free means the door is free: "Free", "No cover", "Free with RSVP", "$0".
 * Scraped prices also arrive as "FromFree" / "From Free" for ticketed rooms
 * whose cheapest tier costs nothing. "Free drink with $20 ticket" is not free.
 */
export function isFree(price: string | null | undefined): boolean {
    if (!price) return false;
    const p = price.toLowerCase().replace(/\s+/g, ' ').trim();
    // Any real dollar amount means someone pays: "Free before 10, $10 after".
    if (/\$[1-9]/.test(p)) return false;
    return /free|no cover|^\$0(\.00)?$/.test(p);
}

const text = (e: PresetEvent) => `${e.vibe || ''} ${e.title}`;

/** Walk-in formats that are free to enter even when no price was recorded. */
const LIKELY_FREE = /market|bazaar|flea|pop.?up|parking lot sale|\bswap\b|opening reception|toy (run|drive)|watch party|open mic/i;

export const PRESETS: Record<PresetKey, Preset> = {
    weeknights: {
        key: 'weeknights', label: 'Weeknights', window: 'weeknights',
        headline: 'Weeknights in LA', teaser: '',
        intro: 'No such thing as a slow week. {n} weeknight picks 👇',
        outro: "Send this to the friend who says there's nothing to do on a Tuesday.",
        hashtags: [...BASE_TAGS, '#lanightlife', OWN_TAG],
    },
    weekend: {
        key: 'weekend', label: 'This weekend', window: 'weekend',
        headline: 'This weekend in LA', teaser: '',
        intro: 'This weekend in LA: {n} picks 👇',
        outro: "Tag who you're going with.",
        hashtags: [...BASE_TAGS, '#laweekend', '#lanightlife', OWN_TAG],
    },
    week: {
        key: 'week', label: 'This week', window: 'week',
        headline: 'Things to do in LA this week', teaser: '',
        intro: '{n} things to do in LA this week 👇',
        outro: 'Save this so you have a plan.',
        hashtags: [...BASE_TAGS, OWN_TAG],
    },
    free: {
        key: 'free', label: 'Free this week', window: 'week',
        // Half of all events carry no price at all, and the free ones are
        // overrepresented there: nobody prints "$0" on a market flyer. So a
        // blank price counts when the event is the kind you walk into.
        match: e => isFree(e.price) || (!e.price && LIKELY_FREE.test(text(e))),
        headline: 'Free this week in LA', teaser: 'no tickets, no cover',
        intro: '{n} free things to do in LA this week 👇 No tickets, no cover.',
        outro: "Send this to the friend who's saving up for the holidays.",
        hashtags: [...BASE_TAGS, '#freeinla', '#freeeventsla', OWN_TAG],
    },
    comedy: {
        key: 'comedy', label: 'Comedy', window: 'week',
        match: e => /comed|improv|stand.?up|storytell|sketch/i.test(text(e)),
        headline: 'Comedy this week', teaser: '',
        intro: '{n} comedy shows worth leaving the house for 👇',
        outro: 'Tag your funniest friend.',
        hashtags: [...BASE_TAGS, '#lacomedy', '#standupcomedy', OWN_TAG],
    },
    music: {
        key: 'music', label: 'Live music', window: 'week',
        match: e => /music|concert|jazz|band|cabaret|record release/i.test(text(e))
            && !/\bdj\b|dance party/i.test(e.vibe || ''),
        headline: 'Live music this week', teaser: '',
        intro: '{n} shows to catch in LA this week 👇',
        outro: 'Which one are you hitting?',
        hashtags: [...BASE_TAGS, '#lamusic', '#livemusicla', OWN_TAG],
    },
    nightlife: {
        key: 'nightlife', label: 'Dance & DJ', window: 'week',
        match: e => /\bdj\b|dance|nightlife|party|club night/i.test(e.vibe || ''),
        headline: 'Where to dance this week', teaser: '',
        intro: '{n} nights to dance in LA this week 👇',
        outro: 'Tag your dance partner.',
        hashtags: [...BASE_TAGS, '#lanightlife', '#ladj', OWN_TAG],
    },
    markets: {
        key: 'markets', label: 'Markets & pop-ups', window: 'week',
        match: e => /market|pop.?up|flea|bazaar|craft fair|swap/i.test(text(e)),
        headline: 'Markets & pop-ups', teaser: 'shop small this week',
        intro: '{n} markets and pop-ups in LA this week 👇',
        outro: 'Shop small, shop local.',
        hashtags: [...BASE_TAGS, '#lamarkets', '#shoplocalla', OWN_TAG],
    },
};

export const PRESET_ORDER: PresetKey[] = [
    'weeknights', 'weekend', 'week', 'free', 'comedy', 'music', 'nightlife', 'markets',
];

export function isPresetKey(v: unknown): v is PresetKey {
    return typeof v === 'string' && v in PRESETS;
}

// ---------------------------------------------------------------------------
// Dates. Everything is an LA calendar day. The server runs in UTC, and from
// 4pm Pacific onward UTC is already tomorrow, so "today" has to be asked of
// LA rather than taken from the machine.
// ---------------------------------------------------------------------------

export function laToday(now = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(now);
}

/** Noon UTC keeps day arithmetic clear of any DST edge. */
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);

export function addDays(iso: string, n: number): string {
    const d = at(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}

/**
 * The dates a post type covers, from today in LA.
 * - weeknights: Mon–Thu. Mid-week it's today→Thu; from Friday it's next week's.
 * - weekend: Fri–Sun. Mid-weekend it's today→Sun.
 * - week: today and the six days after.
 */
export function presetWindow(key: PresetKey, today = laToday()): { from: string; to: string } {
    const kind = PRESETS[key].window;
    const dow = at(today).getUTCDay(); // 0 Sun … 6 Sat
    if (kind === 'weeknights') {
        if (dow >= 1 && dow <= 4) return { from: today, to: addDays(today, 4 - dow) };
        const toMonday = dow === 0 ? 1 : 8 - dow;
        const from = addDays(today, toMonday);
        return { from, to: addDays(from, 3) };
    }
    if (kind === 'weekend') {
        if (dow === 0) return { from: today, to: today };
        if (dow >= 5) return { from: today, to: addDays(today, 7 - dow) };
        const from = addDays(today, 5 - dow);
        return { from, to: addDays(from, 2) };
    }
    return { from: today, to: addDays(today, 6) };
}

/** "Mon, Dec 14 – Thu, Dec 17" — the cover's date line. */
export function shortRange(from: string, to: string): string {
    const fmt = (iso: string) => at(iso).toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
    });
    return from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`;
}

// ---------------------------------------------------------------------------
// Caption
// ---------------------------------------------------------------------------

export interface CaptionEvent {
    title: string;
    date: string;
    startTime: string | null;
    venue: string;
    venueHandle: string | null;
    price: string | null;
}

/** "8pm", "8:30pm" — caption-sized, unlike the slide's "8:00 PM". */
export function captionTime(t: string | null): string {
    const m = t ? /^(\d{1,2}):(\d{2})/.exec(t) : null;
    if (!m) return '';
    const h24 = Number(m[1]);
    const h = h24 % 12 || 12;
    const suffix = h24 >= 12 ? 'pm' : 'am';
    return m[2] === '00' ? `${h}${suffix}` : `${h}:${m[2]}${suffix}`;
}

/**
 * Prices as a caption would say them. "From $17.85" → "from $18",
 * "$35 (accessible pricing available)" → "$35". Anything long and
 * unrecognisable is dropped rather than pasted into the post.
 */
export function captionPrice(price: string | null): string {
    if (!price) return '';
    const p = price.trim();
    if (isFree(p)) return /no cover/i.test(p) ? 'no cover' : 'free';
    const m = /^(from\s*)?\$(\d+)(?:\.(\d{2}))?/i.exec(p);
    if (m) {
        const dollars = Math.round(Number(`${m[2]}.${m[3] || '0'}`));
        return `${m[1] ? 'from ' : ''}$${dollars}`;
    }
    return p.length <= 16 ? p : '';
}

/** Words that stay capitalised when a title is rescued from ALL CAPS. */
const KEEP_CAPS = new Set(['DJ', 'LA', 'DTLA', 'NYE', 'UCB', 'USA', 'MC', 'EP', 'LP', 'II', 'III', 'IV', 'TV', 'R&B', 'NYC', 'UK', 'B2B']);
const SMALL = new Set(['a', 'an', 'and', 'at', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'w/', 'with', 'ft.', 'feat.', 'vs.']);

/** Scraped titles often arrive in caps; a caption full of them reads as shouting. */
export function captionTitle(title: string): string {
    const t = title.trim();
    const letters = t.replace(/[^A-Za-z]/g, '');
    if (!letters || letters !== letters.toUpperCase()) return t;
    // One word in caps is a stylised name ("ASSSSCAT", "BUMP!"), not shouting.
    if (!/\s/.test(t)) return t;
    return t.split(/\s+/).map((word, i) => {
        const bare = word.replace(/[^A-Za-z&]/g, '');
        if (KEEP_CAPS.has(bare)) return word;
        const lower = word.toLowerCase();
        if (i > 0 && SMALL.has(lower)) return lower;
        return lower.replace(/(^|[\s\-/("“'])([a-z])/g, (_, pre, c) => pre + c.toUpperCase());
    }).join(' ');
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

const dayLabel = (iso: string) => at(iso)
    .toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric', timeZone: 'UTC' })
    .replace(',', '')
    .toUpperCase();

/**
 * The post caption, grouped by day in slide order. Venues are @-mentioned
 * when a handle is on file. The mention notifies the venue, which is half the
 * point of tagging. Without one, the venue's name is written out.
 */
export function buildCaption(preset: Preset | null, events: CaptionEvent[]): string {
    const p = preset ?? PRESETS.week;
    const lines: string[] = [p.intro.replace('{n}', String(events.length)), ''];

    let day = '';
    for (const e of events) {
        if (e.date !== day) {
            if (day) lines.push('');
            lines.push(dayLabel(e.date));
            day = e.date;
        }
        // "Holiday Market at Lore Leimert Park" already says where; only the
        // handle adds anything then.
        const named = squash(e.title).includes(squash(e.venue.replace(/\s*\(.*\)\s*$/, '')));
        const where = e.venueHandle || (named ? '' : e.venue);
        const price = captionPrice(e.price);
        // On the free post every line would say "free"; say it once, up top.
        const showPrice = price && !(p.key === 'free' && (price === 'free' || price === 'no cover'));
        const bits = [captionTime(e.startTime), showPrice ? price : ''].filter(Boolean);
        lines.push(`${captionTitle(e.title)}${where ? ` at ${where}` : ''}${bits.length ? ` · ${bits.join(' · ')}` : ''}`);
    }

    lines.push('', p.outro, 'Full list + map → link in bio', '', p.hashtags.join(' '));
    return lines.join('\n');
}

/** Normalise whatever was typed into "@handle", or null if it isn't one. */
export function normalizeHandle(raw: string): string | null {
    const h = raw.trim()
        .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
        .replace(/[/?#].*$/, '')
        .replace(/^@+/, '');
    return /^[A-Za-z0-9._]{1,30}$/.test(h) ? `@${h.toLowerCase()}` : null;
}
