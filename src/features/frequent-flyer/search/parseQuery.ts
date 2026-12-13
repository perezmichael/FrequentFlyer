/**
 * Turn whatever someone types into structured search intent, instantly and
 * without a network call.
 *
 * "free comedy in silverlake friday night" becomes:
 *   range Fri · evening · free · place Silver Lake · topic comedy
 * and every piece is shown back as a chip that can be removed, so a wrong
 * guess costs one tap instead of a retyped query (the pattern Linear's AI
 * filters and Airbnb's search both use).
 *
 * Order matters. Places are read before dates so "sun valley" isn't taken
 * as Sunday, and dates before topics so "date night" is still a mood, not a
 * calendar date. Anything left that isn't a stopword is a literal term
 * (an artist, a venue, "crush 40") that the results must contain.
 */
import { DateRange, addDays, nextWeekday, weekendRange, todayIso, parseIso, isoDate } from './dates';
import { TOPICS, PLACE_ALIASES, STOPWORDS } from './lexicon';
import { tokenize, compact, fuzzyEqual, stem, normalize } from './text';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'late';

export interface SearchIntent {
    /** Literal words the results must contain, each one (AND). */
    terms: string[];
    /** Topic keys from the lexicon, each required. */
    topics: string[];
    /** Canonical neighborhood names; any of them. */
    neighborhoods: string[];
    range: (DateRange & { label?: string }) | null;
    /** "fridays": every Friday, rather than the next one. */
    weekdays: number[] | null;
    timeOfDay: TimeOfDay | null;
    free: boolean;
    maxPrice: number | null;
    nearMe: boolean;
    /** Related words from the AI pass. Any of them satisfies it. */
    related: string[];
    /** The AI's one-line reading of the query, when it ran. */
    summary: string | null;
}

export const EMPTY_INTENT: SearchIntent = {
    terms: [], topics: [], neighborhoods: [], range: null, weekdays: null,
    timeOfDay: null, free: false, maxPrice: null, nearMe: false, related: [], summary: null,
};

const DAY_WORDS: Record<string, number> = {
    sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2,
    wednesday: 3, wed: 3, weds: 3, thursday: 4, thu: 4, thur: 4, thurs: 4,
    friday: 5, fri: 5, saturday: 6, sat: 6,
};
const DAY_PLURALS: Record<string, number> = {
    sundays: 0, mondays: 1, tuesdays: 2, wednesdays: 3, thursdays: 4, fridays: 5, saturdays: 6,
};
const MONTHS: Record<string, number> = {
    jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4,
    jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8,
    oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

/** A date that has already passed this year means next year's. */
function resolveMonthDay(month: number, day: number, today: string): string | null {
    const t = parseIso(today);
    let d = new Date(t.getFullYear(), month, day);
    if (d.getMonth() !== month) return null; // "feb 31"
    if (isoDate(d) < today) d = new Date(t.getFullYear() + 1, month, day);
    return isoDate(d);
}

function ordinal(tok: string): number | null {
    const m = tok.match(/^(\d{1,2})(st|nd|rd|th)?$/);
    if (!m) return null;
    const n = Number(m[1]);
    return n >= 1 && n <= 31 ? n : null;
}

interface PlaceCandidate { key: string; names: string[]; words: number }

function placeCandidates(known: readonly string[]): PlaceCandidate[] {
    const out: PlaceCandidate[] = [];
    for (const n of known) out.push({ key: compact(n), names: [n], words: tokenize(n).length });
    for (const [alias, names] of Object.entries(PLACE_ALIASES)) {
        // Regions keep only the areas that actually have events, so "eastside"
        // can't produce a chip for a neighborhood with nothing on.
        const present = names.filter(n => known.includes(n));
        if (present.length) out.push({ key: compact(alias), names: present, words: tokenize(alias).length });
    }
    // Longest first: "east hollywood" must win over "hollywood".
    return out.sort((a, b) => b.key.length - a.key.length);
}

/** Topic triggers, longest first so "live music" beats "music". */
const TRIGGERS = TOPICS
    .flatMap(t => t.triggers.map(tr => ({ topic: t.key, words: tokenize(tr) })))
    .sort((a, b) => b.words.length - a.words.length);

export function parseQuery(
    query: string,
    knownNeighborhoods: readonly string[],
    today = todayIso(),
): SearchIntent {
    const intent: SearchIntent = { ...EMPTY_INTENT, terms: [], topics: [], neighborhoods: [], related: [] };
    const tokens = tokenize(query);
    if (!tokens.length) return intent;
    const used = new Array(tokens.length).fill(false);
    const free = (i: number, n = 1) => {
        for (let k = i; k < i + n; k++) if (k >= tokens.length || used[k]) return false;
        return true;
    };
    const take = (i: number, n = 1) => { for (let k = i; k < i + n; k++) used[k] = true; };
    const at = (i: number) => tokens[i] ?? '';

    // --- Near me -----------------------------------------------------------
    for (let i = 0; i < tokens.length; i++) {
        const two = `${at(i)} ${at(i + 1)}`;
        if (['near me', 'around me', 'close by', 'walking distance'].includes(two) && free(i, 2)) {
            intent.nearMe = true; take(i, 2);
        } else if (['nearby', 'closeby'].includes(at(i)) && free(i)) {
            intent.nearMe = true; take(i);
        }
    }

    // --- Places (before dates: "sun valley" is not Sunday) -------------------
    const places = placeCandidates(knownNeighborhoods);
    for (let i = 0; i < tokens.length; i++) {
        if (used[i]) continue;
        for (const cand of places) {
            let hit = false;
            // Compare 1–3 token windows compacted, so "silver lake",
            // "silverlake" and "silver lak" all land on Silver Lake.
            for (let n = Math.min(3, cand.words + 1); n >= 1 && !hit; n--) {
                if (!free(i, n)) continue;
                const win = tokens.slice(i, i + n).join('');
                // Exact for short keys (DTLA, LB): a typo budget on four
                // letters matches half the dictionary.
                const ok = cand.key.length <= 4 ? win === cand.key : (win === cand.key || fuzzyEqual(win, cand.key));
                if (ok) {
                    take(i, n);
                    for (const name of cand.names) if (!intent.neighborhoods.includes(name)) intent.neighborhoods.push(name);
                    hit = true;
                }
            }
            if (hit) break;
        }
    }

    // --- Dates & times -------------------------------------------------------
    const setRange = (from: string, to: string, label?: string) => {
        if (!intent.range) intent.range = { from, to, label };
    };
    for (let i = 0; i < tokens.length; i++) {
        if (used[i]) continue;
        const w = at(i), next = at(i + 1), prev = i > 0 && !used[i - 1] ? at(i - 1) : '';
        const isNext = prev === 'next';
        const eat = (n = 1) => { take(i, n); if (isNext || prev === 'this') used[i - 1] = true; };

        if (w === 'tonight' || w === 'tonite') { setRange(today, today, 'Tonight'); intent.timeOfDay ??= 'evening'; eat(); continue; }
        if (w === 'today') { setRange(today, today, 'Today'); eat(); continue; }
        if (['tomorrow', 'tmrw', 'tmr', 'tomorow', 'tommorow', 'tommorrow'].includes(w)) {
            const t = addDays(today, 1); setRange(t, t, 'Tomorrow'); eat(); continue;
        }
        if (w === 'weekend') {
            // "Next weekend" is the one after the coming Monday, so on a
            // Sunday it's this Friday, not just the following Sunday.
            const r = weekendRange(isNext ? nextWeekday(addDays(today, 1), 1) : today);
            setRange(r.from, r.to, isNext ? 'Next weekend' : 'This weekend'); eat(); continue;
        }
        if (w === 'week' && (isNext || prev === 'this')) {
            if (isNext) {
                const mon = nextWeekday(addDays(today, 1), 1);
                setRange(mon, addDays(mon, 6), 'Next week');
            } else {
                setRange(today, addDays(today, 6), 'This week');
            }
            eat(); continue;
        }
        if (w === 'month' && prev === 'this') {
            const t = parseIso(today);
            setRange(today, isoDate(new Date(t.getFullYear(), t.getMonth() + 1, 0)), 'This month');
            eat(); continue;
        }
        if (w === 'nye' || (w === 'new' && next.startsWith('year') && at(i + 2) === 'eve')) {
            const d = resolveMonthDay(11, 31, today)!; setRange(d, d, 'New Year’s Eve');
            take(i, w === 'nye' ? 1 : 3); continue;
        }
        if (w in DAY_PLURALS) {
            intent.weekdays = [...(intent.weekdays ?? []), DAY_PLURALS[w]]; take(i); continue;
        }
        if (w in DAY_WORDS) {
            let d = nextWeekday(today, DAY_WORDS[w]);
            if (isNext && d < addDays(today, 7)) d = addDays(d, 7);
            setRange(d, d); eat(); continue;
        }
        if (w in MONTHS) {
            const day = ordinal(next);
            if (day) {
                const d = resolveMonthDay(MONTHS[w], day, today);
                if (d) { setRange(d, d); take(i, 2); continue; }
            }
            // "20th of december" / "20 dec"
            const before = i > 0 && !used[i - 1] ? ordinal(at(i - 1)) : null;
            if (before) {
                const d = resolveMonthDay(MONTHS[w], before, today);
                if (d) { setRange(d, d); take(i - 1, 2); if (at(i - 2) === 'the') used[i - 2] = true; continue; }
            }
        }
        const md = w.match(/^(\d{1,2})\/(\d{1,2})$/);
        if (md) {
            const d = resolveMonthDay(Number(md[1]) - 1, Number(md[2]), today);
            if (d) { setRange(d, d); take(i); continue; }
        }
        // "the 20th": this month, or next if it's passed.
        if (prev === 'the' && /^\d{1,2}(st|nd|rd|th)$/.test(w)) {
            const n = ordinal(w)!;
            const t = parseIso(today);
            let d = new Date(t.getFullYear(), t.getMonth(), n);
            if (isoDate(d) < today) d = new Date(t.getFullYear(), t.getMonth() + 1, n);
            setRange(isoDate(d), isoDate(d)); take(i - 1, 2); continue;
        }

        // Time of day.
        if (w === 'late' && (next === 'night' || next === 'nite')) { intent.timeOfDay = 'late'; take(i, 2); continue; }
        if (w === 'late' || w === 'latenight' || w === 'afterhours') { intent.timeOfDay = 'late'; take(i); continue; }
        if (w === 'morning' || w === 'mornings') { intent.timeOfDay = 'morning'; take(i); continue; }
        if (w === 'afternoon' || w === 'afternoons' || w === 'daytime') { intent.timeOfDay = 'afternoon'; take(i); continue; }
        if (w === 'evening' || w === 'evenings' || w === 'night' || w === 'nite') {
            // "night" alone is just filler in "a night out"; it means evening
            // only next to a day ("friday night", "tomorrow night").
            const afterDay = i > 0 && used[i - 1] && (at(i - 1) in DAY_WORDS || at(i - 1).startsWith('tom') || at(i - 1) === 'tmrw');
            if (w.startsWith('even') || afterDay) { intent.timeOfDay ??= 'evening'; take(i); continue; }
        }
    }

    // --- Price -------------------------------------------------------------
    for (let i = 0; i < tokens.length; i++) {
        if (used[i]) continue;
        const w = at(i), next = at(i + 1);
        if (w === 'free' || w === 'gratis') { intent.free = true; take(i); if (['entry', 'admission'].includes(next)) take(i + 1); continue; }
        if (w === 'no' && next === 'cover') { intent.free = true; take(i, 2); continue; }
        if (w === 'cheap' || w === 'budget' || w === 'affordable') { intent.maxPrice ??= 15; take(i); continue; }
        if (['under', 'below', 'max', 'upto'].includes(w) || (w === 'less' && next === 'than')) {
            const j = w === 'less' ? i + 2 : i + 1;
            const num = at(j).replace(/^\$/, '').replace(/bucks?$|dollars?$/, '');
            if (/^\d{1,4}$/.test(num)) {
                intent.maxPrice = Number(num); take(i, j - i + 1);
                if (/^(bucks?|dollars?)$/.test(at(j + 1))) take(j + 1);
                continue;
            }
        }
        if (/^\$\d{1,4}$/.test(w)) { intent.maxPrice = Number(w.slice(1)); take(i); continue; }
    }

    // --- Topics ------------------------------------------------------------
    for (let i = 0; i < tokens.length; i++) {
        if (used[i]) continue;
        for (const tr of TRIGGERS) {
            const n = tr.words.length;
            if (!free(i, n)) continue;
            const win = tokens.slice(i, i + n);
            const ok = n === 1
                ? stem(win[0]) === stem(tr.words[0]) || fuzzyEqual(win[0], tr.words[0])
                : win.join(' ') === tr.words.join(' ') || compact(win.join(' ')) === compact(tr.words.join(' '));
            if (ok) {
                take(i, n);
                if (!intent.topics.includes(tr.topic)) intent.topics.push(tr.topic);
                break;
            }
        }
        // "standup" typed as one word against the "stand up" trigger.
        if (!used[i]) {
            for (const tr of TRIGGERS) {
                if (tr.words.length > 1 && compact(at(i)) === tr.words.join('')) {
                    take(i);
                    if (!intent.topics.includes(tr.topic)) intent.topics.push(tr.topic);
                    break;
                }
            }
        }
    }

    // --- Whatever's left is literal ----------------------------------------
    for (let i = 0; i < tokens.length; i++) {
        if (used[i]) continue;
        const w = tokens[i].replace(/^\$/, '');
        if (!w || STOPWORDS.has(w)) continue;
        // Single letters are noise, but a number is often a name ("Crush 40").
        if (w.length < 2 && !/\d/.test(w)) continue;
        intent.terms.push(w);
    }
    // Keep a quoted multi-word name together for display, but match per word.
    intent.terms = Array.from(new Set(intent.terms.map(normalize)));
    return intent;
}

/** Whether the intent asks for anything at all. */
export function intentIsEmpty(i: SearchIntent): boolean {
    return !i.terms.length && !i.topics.length && !i.neighborhoods.length && !i.range
        && !i.weekdays && !i.timeOfDay && !i.free && i.maxPrice === null && !i.nearMe && !i.related.length;
}
