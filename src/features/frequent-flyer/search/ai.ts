/**
 * The model's reading of a query, and how it folds into the local one.
 *
 * Shared by the /api/search route (which sanitizes the model's output into
 * this shape) and the home page (which merges it). Kept free of server-only
 * imports so both sides can use it.
 */
import { TOPICS } from './lexicon';
import type { SearchIntent, TimeOfDay } from './parseQuery';
import { normalize, compact, fuzzyEqual } from './text';

export interface AiReading {
    /** One short line saying how the query was read: "Chill live music, Friday night". */
    summary: string;
    /** Names that must appear: an artist, venue or event title. */
    mustMatch: string[];
    /** Words likely to appear in a matching event. Any of them will do. */
    related: string[];
    topics: string[];
    neighborhoods: string[];
    dateFrom: string | null;
    dateTo: string | null;
    weekdays: number[];
    timeOfDay: TimeOfDay | null;
    free: boolean;
    maxPrice: number | null;
    nearMe: boolean;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const TOPIC_KEYS = new Set(TOPICS.map(t => t.key));
const TODS = new Set(['morning', 'afternoon', 'evening', 'late']);

function strings(v: unknown, max: number, len = 48): string[] {
    if (!Array.isArray(v)) return [];
    return v
        .filter((s): s is string => typeof s === 'string')
        .map(s => s.trim().slice(0, len))
        .filter(Boolean)
        .slice(0, max);
}

/**
 * Model output is untrusted input. Everything is type-checked, clamped and
 * reduced to values the matcher already understands, so a strange answer
 * can at worst produce a strange filter, never markup or script.
 */
export function sanitizeReading(raw: unknown): AiReading {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const dateFrom = typeof r.dateFrom === 'string' && ISO.test(r.dateFrom) ? r.dateFrom : null;
    let dateTo = typeof r.dateTo === 'string' && ISO.test(r.dateTo) ? r.dateTo : null;
    if (dateFrom && (!dateTo || dateTo < dateFrom)) dateTo = dateFrom;
    const price = typeof r.maxPrice === 'number' && r.maxPrice > 0 && r.maxPrice < 10_000 ? Math.round(r.maxPrice) : null;
    return {
        summary: typeof r.summary === 'string' ? r.summary.trim().slice(0, 90) : '',
        mustMatch: strings(r.mustMatch, 4),
        related: strings(r.related, 16, 32),
        topics: strings(r.topics, 4).filter(t => TOPIC_KEYS.has(t)),
        neighborhoods: strings(r.neighborhoods, 12, 40),
        dateFrom,
        dateTo: dateFrom ? dateTo : null,
        weekdays: Array.isArray(r.weekdays)
            ? Array.from(new Set(r.weekdays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)))
            : [],
        timeOfDay: typeof r.timeOfDay === 'string' && TODS.has(r.timeOfDay) ? r.timeOfDay as TimeOfDay : null,
        free: r.free === true,
        maxPrice: price,
        nearMe: r.nearMe === true,
    };
}

function resolvePlace(name: string, known: readonly string[]): string | null {
    const c = compact(name);
    return known.find(k => compact(k) === c)
        ?? known.find(k => compact(k).length > 4 && fuzzyEqual(compact(k), c))
        ?? null;
}

/**
 * Local parse first, model second.
 *
 * The deterministic parser is right about the things it recognizes (a date
 * it read is the date), so it wins wherever it found something. The model
 * fills in what it couldn't read and replaces the leftover literal words:
 * "something for my mom who likes 70s music" leaves "mom", "likes", "70s" as
 * terms locally, which would match nothing. The model turns them into
 * related words such as disco, soul and funk.
 */
export function mergeReading(local: SearchIntent, ai: AiReading, known: readonly string[]): SearchIntent {
    const merged: SearchIntent = { ...local };
    if (!merged.range && ai.dateFrom) merged.range = { from: ai.dateFrom, to: ai.dateTo ?? ai.dateFrom };
    if (!merged.weekdays && ai.weekdays.length) merged.weekdays = ai.weekdays;
    merged.timeOfDay ??= ai.timeOfDay;
    merged.free ||= ai.free;
    if (merged.maxPrice === null) merged.maxPrice = ai.maxPrice;
    merged.nearMe ||= ai.nearMe;

    const places = new Set(local.neighborhoods);
    for (const n of ai.neighborhoods) {
        const hit = resolvePlace(n, known);
        if (hit) places.add(hit);
    }
    merged.neighborhoods = Array.from(places);

    // The model's topics widen rather than narrow: they go into the any-of
    // set, so a mood it inferred can't empty the page.
    const related = new Set(ai.related.map(normalize).filter(Boolean));
    for (const key of ai.topics) {
        if (local.topics.includes(key)) continue;
        for (const m of TOPICS.find(t => t.key === key)?.matches.slice(0, 6) ?? []) related.add(m);
    }
    // Local leftovers stay in as soft signals, in case the model dropped a
    // word that mattered.
    for (const t of local.terms) related.add(t);

    merged.terms = Array.from(new Set(ai.mustMatch.map(normalize).filter(Boolean)));
    merged.related = merged.terms.length || related.size ? Array.from(related) : [];
    merged.summary = ai.summary || null;
    return merged;
}
