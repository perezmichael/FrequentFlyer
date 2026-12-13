/**
 * Score one listing against a SearchIntent.
 *
 * Small-catalog search done in the browser: ~300 listings, normalized once,
 * matched on every keystroke in well under a frame. Hosted engines (Algolia,
 * Typesense) would add a service and a bill to do the same thing at this size.
 *
 * Every requirement (a literal term, a topic, the AI's related words) must
 * be met for an exact match. When nothing meets all of them, the caller falls
 * back to anything meeting at least one, ranked by score, and says so. An
 * empty page is the worst answer a search box can give.
 */
import { TOPIC_BY_KEY } from './lexicon';
import { SearchIntent, TimeOfDay } from './parseQuery';
import { normalize, fuzzyEqual, stem, typoBudget } from './text';

export interface SearchDoc {
    title: string;
    venue: string;
    place: string;
    category: string;
    body: string;
    /** Per-field token lists, for word-level and fuzzy matching. */
    tokens: Record<Field, string[]>;
}

type Field = 'title' | 'venue' | 'place' | 'category' | 'body';
const FIELDS: Field[] = ['title', 'venue', 'place', 'category', 'body'];
const WEIGHT: Record<Field, number> = { title: 5, venue: 4, place: 3, category: 3, body: 1 };

export function buildDoc(f: { title: string; venue?: string; place?: string; category?: string; body?: string }): SearchDoc {
    const doc = {
        title: normalize(f.title),
        venue: normalize(f.venue ?? ''),
        place: normalize(f.place ?? ''),
        category: normalize(f.category ?? ''),
        // The feed's placeholder copy must not make every event match "description".
        body: normalize(f.body && f.body !== 'No description available' ? f.body : ''),
    } as Omit<SearchDoc, 'tokens'>;
    const tokens = {} as Record<Field, string[]>;
    for (const k of FIELDS) tokens[k] = doc[k] ? doc[k].split(' ') : [];
    return { ...doc, tokens };
}

/** 1 exact word, 0.85 prefix, 0.6 typo, 0 none. */
function wordQuality(word: string, tokens: string[]): number {
    const w = stem(word);
    let best = 0;
    for (const t of tokens) {
        if (t === word || stem(t) === w) return 1;
        // Prefix credit is for a word still being typed ("aparn" → Aparna),
        // so the rest has to be short: otherwise "disco" finds "discounted".
        if (word.length >= 3 && t.startsWith(word) && t.length - word.length <= 3) best = Math.max(best, 0.85);
        else if (best < 0.6 && typoBudget(word.length) > 0 && fuzzyEqual(word, t)) best = 0.6;
    }
    return best;
}

/** Best weighted match of a word or phrase across the doc's fields. */
function phraseScore(phrase: string, doc: SearchDoc, fields: Field[] = FIELDS): number {
    const p = normalize(phrase);
    if (!p) return 0;
    let best = 0;
    if (p.includes(' ')) {
        for (const f of fields) {
            const text = ` ${doc[f]} `;
            if (text.includes(` ${p} `) || text.includes(` ${p}s `)) best = Math.max(best, WEIGHT[f]);
            // "standup" in the doc vs "stand up" in the query, and the reverse.
            else if (doc[f].replace(/ /g, '').includes(p.replace(/ /g, ''))) best = Math.max(best, WEIGHT[f] * 0.8);
        }
        return best;
    }
    for (const f of fields) {
        if (!doc.tokens[f].length) continue;
        const q = wordQuality(p, doc.tokens[f]);
        if (q) best = Math.max(best, WEIGHT[f] * q);
        // A run-together word: "silverlake" against "silver lake".
        else if (p.length >= 6 && doc[f].replace(/ /g, '').includes(p)) best = Math.max(best, WEIGHT[f] * 0.7);
    }
    return best;
}

export interface MatchResult {
    /** Requirements met / total. 1 = exact match. */
    coverage: number;
    score: number;
    requirements: number;
}

export function matchText(intent: SearchIntent, doc: SearchDoc): MatchResult {
    let met = 0, total = 0, score = 0;

    for (const term of intent.terms) {
        total++;
        const s = phraseScore(term, doc);
        if (s > 0) { met++; score += s; }
    }
    for (const key of intent.topics) {
        const topic = TOPIC_BY_KEY[key];
        if (!topic) continue;
        total++;
        let best = 0;
        for (const m of topic.matches) best = Math.max(best, phraseScore(m, doc));
        if (best > 0) { met++; score += best; }
    }
    if (intent.related.length) {
        total++;
        let hits = 0, best = 0;
        for (const r of intent.related) {
            const s = phraseScore(r, doc);
            if (s > 0) { hits++; best = Math.max(best, s); }
        }
        // Several related words landing is a stronger signal than one.
        if (hits) { met++; score += best + Math.min(hits - 1, 3) * 0.5; }
    }
    return { coverage: total ? met / total : 1, score, requirements: total };
}

/**
 * What a price string says, as far as it says anything.
 * "Free", "No cover", "FromFree" → free. "$10 ADVANCE $15 DOS" → from 10.
 * Null/empty → unknown, which is most of the feed.
 */
export function parsePrice(price: string | null | undefined): { free: boolean; min: number | null } | null {
    if (!price) return null;
    const p = price.toLowerCase();
    if (/free|no cover|donation/.test(p) && !/\$\s*[1-9]/.test(p)) return { free: true, min: 0 };
    const nums = (p.match(/\d+(?:\.\d+)?/g) ?? []).map(Number).filter(n => n >= 0);
    if (!nums.length) return /free/.test(p) ? { free: true, min: 0 } : null;
    const min = Math.min(...nums);
    return { free: min === 0, min };
}

/** Free per the price, or per the copy when the price field is blank. */
export function looksFree(price: string | null | undefined, description: string): boolean {
    const p = parsePrice(price);
    if (p) return p.free;
    return /\bfree (entry|admission|event|show|to attend)\b|\bno cover\b|\bfree\b.*\brsvp\b|\bfree!/i.test(description || '');
}

export function priceWithin(price: string | null | undefined, description: string, max: number): boolean {
    const p = parsePrice(price);
    if (p) return p.free || (p.min !== null && p.min <= max);
    return looksFree(price, description);
}

/**
 * Start time against a part of the day. An event with no start time passes:
 * about a quarter of the week has none, and dropping them all from "tonight"
 * would hide a quarter of tonight.
 */
export function inTimeOfDay(startTime: string | null | undefined, tod: TimeOfDay): boolean {
    if (!startTime) return true;
    const h = Number(startTime.split(':')[0]);
    if (Number.isNaN(h)) return true;
    switch (tod) {
        case 'morning': return h >= 5 && h < 12;
        case 'afternoon': return h >= 11 && h < 17;
        case 'evening': return h >= 16 || h < 4;
        case 'late': return h >= 21 || h < 4;
    }
}

/** Great-circle distance in km. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

export const NEAR_ME_KM = 5;
