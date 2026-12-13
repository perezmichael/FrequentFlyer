/**
 * The home feed's filter pipeline: time window, place, price, picks and text,
 * over one-off events and weekly nights together.
 *
 * Pure and synchronous. ~300 listings run in about a millisecond, so it
 * re-runs on every keystroke, and the empty state can run it again for the
 * neighbouring time windows to say "nothing tonight, but 12 this week".
 */
import type { Event } from '@/features/frequent-flyer/data/events';
import type { RecurringEvent } from '@/features/frequent-flyer/data/recurringEvents';
import { DateRange, FAR_FUTURE, firstWeekdayIn, nextWeekday, weekdayOf } from './dates';
import { SearchDoc, buildDoc, matchText, inTimeOfDay, looksFree, priceWithin, distanceKm, NEAR_ME_KM } from './match';
import type { SearchIntent } from './parseQuery';

export type BaseItem =
    | { kind: 'event'; data: Event; doc: SearchDoc }
    | { kind: 'recurring'; data: RecurringEvent; doc: SearchDoc };

export type PlacedItem = BaseItem & {
    /** YYYY-MM-DD this item happens within the window. */
    sortDate: string;
    sortDay: number;
    /** Text relevance; 0 when nothing was searched. */
    score: number;
};

export function toBaseItems(events: Event[], recurring: RecurringEvent[]): BaseItem[] {
    const out: BaseItem[] = [];
    for (const e of events) {
        out.push({
            kind: 'event', data: e,
            doc: buildDoc({
                title: e.title, venue: e.venueName ?? e.location.split(',')[0],
                place: e.neighborhood, category: e.vibe.join(' '), body: e.description,
            }),
        });
    }
    for (const r of recurring) {
        out.push({
            kind: 'recurring', data: r,
            doc: buildDoc({
                title: r.event_name, venue: r.venue_name, place: r.neighborhood,
                category: `${r.category} weekly`, body: r.description ?? '',
            }),
        });
    }
    return out;
}

export interface FilterOptions {
    range: DateRange;
    /** Weekly nights are left out of "later". They're already in this week. */
    includeRecurring: boolean;
    intent: SearchIntent;
    /** The viewer's position, when "near me" was asked and allowed. */
    near: { lat: number; lng: number } | null;
    collection: string | null;
    picksOnly: boolean;
}

export interface FilterResult {
    items: PlacedItem[];
    /** True when nothing met every requirement and these are the closest. */
    fallback: boolean;
    /** Whether any text requirement (term, topic, related) was in play. */
    textual: boolean;
}

export function filterItems(base: BaseItem[], o: FilterOptions): FilterResult {
    const { intent } = o;
    const placed: (PlacedItem & { coverage: number })[] = [];
    let textual = false;

    for (const item of base) {
        let sortDate: string;
        if (item.kind === 'event') {
            sortDate = item.data.date;
            if (sortDate < o.range.from || sortDate > o.range.to) continue;
        } else {
            if (!o.includeRecurring) continue;
            const d = o.range.to === FAR_FUTURE
                ? nextWeekday(o.range.from, item.data.day_of_week)
                : firstWeekdayIn(o.range, item.data.day_of_week);
            if (!d) continue;
            sortDate = d;
        }
        const sortDay = item.kind === 'event' ? weekdayOf(sortDate) : item.data.day_of_week;

        if (intent.weekdays && !intent.weekdays.includes(sortDay)) continue;

        const start = item.kind === 'event' ? item.data.startTime : item.data.start_time;
        if (intent.timeOfDay && !inTimeOfDay(start, intent.timeOfDay)) continue;

        const hood = item.data.neighborhood;
        if (intent.neighborhoods.length && !intent.neighborhoods.includes(hood)) continue;

        if (o.near) {
            const { lat, lng } = item.data;
            if (lat == null || lng == null || distanceKm(o.near, { lat, lng }) > NEAR_ME_KM) continue;
        }

        const price = item.kind === 'event' ? item.data.price : null;
        const desc = (item.kind === 'event' ? item.data.description : item.data.description) ?? '';
        if (intent.free && !looksFree(price, desc)) continue;
        if (intent.maxPrice !== null && !priceWithin(price, desc, intent.maxPrice)) continue;

        // Weekly nights can't be part of a festival week or a pick: neither is
        // something they're curated for.
        if (o.collection && !(item.kind === 'event' && item.data.collection === o.collection)) continue;
        if (o.picksOnly && !(item.kind === 'event' && item.data.curationLevel === 'ff_curated')) continue;

        const m = matchText(intent, item.doc);
        if (m.requirements) textual = true;
        if (m.requirements && m.coverage === 0) continue;
        placed.push({ ...item, sortDate, sortDay, score: m.score, coverage: m.coverage } as PlacedItem & { coverage: number });
    }

    if (!textual) return { items: placed, fallback: false, textual };
    const exact = placed.filter(p => p.coverage === 1);
    if (exact.length) return { items: exact, fallback: false, textual };
    // Closest: whatever met the most requirements.
    const best = Math.max(0, ...placed.map(p => p.coverage));
    return { items: placed.filter(p => p.coverage === best), fallback: true, textual };
}
