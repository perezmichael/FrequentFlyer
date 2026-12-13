'use client';

import { Fragment, useState, useMemo, useEffect, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import EventCard2 from './EventCard2';
import RecurringEventCard from './RecurringEventCard';
import EventDetailSheet from './EventDetailSheet';
import MapLoader from '@/components/MapLoader';
import styles from './HomeClient.module.css';
import FilterPillRow, { PillSpec } from './FilterPillRow';
import SmartSearch, { AiState, SearchSuggestion, UnderstoodChip } from './SmartSearch';
import { capture } from '@/lib/analytics';
import { hasRealImage } from '@/features/frequent-flyer/data/vibePlaceholders';
import { Event } from '@/features/frequent-flyer/data/events';
import { RecurringEvent, DAY_NAMES, formatRecurringSchedule } from '@/features/frequent-flyer/data/recurringEvents';
import {
    When, whenRange, todayIso, laHour, addDays, dayHeading, rangeLabel, shortDate, daysBetween,
} from '@/features/frequent-flyer/search/dates';
import { parseQuery, SearchIntent } from '@/features/frequent-flyer/search/parseQuery';
import { AiReading, mergeReading, sanitizeReading } from '@/features/frequent-flyer/search/ai';
import { toBaseItems, filterItems, PlacedItem, FilterOptions } from '@/features/frequent-flyer/search/engine';
import { NEAR_ME_KM } from '@/features/frequent-flyer/search/match';
import { CHIP_TOPICS, TOPIC_BY_KEY } from '@/features/frequent-flyer/search/lexicon';
import { normalize, compact, tokenize } from '@/features/frequent-flyer/search/text';

const Map = dynamic(() => import('@/features/frequent-flyer/components/Map'), {
    ssr: false,
    loading: () => <MapLoader />,
});

interface HomeClientProps {
    initialEvents: Event[];
    recurringEvents?: RecurringEvent[];
    /**
     * Open scoped to one neighborhood — the /[neighborhood] landing pages.
     *
     * Seeds the filter rather than locking it: someone who lands on
     * /long-beach from a flyer should still be able to look at the rest of LA
     * without hitting a wall. The canonical name as venues store it.
     */
    initialNeighborhood?: string;
    /**
     * Open scoped to a collection — the /sound-and-fury style landing pages.
     * Same treatment as a neighborhood: seeds the filter, doesn't lock it.
     */
    initialCollection?: string;
    /** Collections with upcoming events, for the filter pill. */
    collections?: { slug: string; label: string; count: number }[];
}

/**
 * The time controls, in the order people need them.
 *
 * PostHog, Aug–Dec 2026: 82% of day-pill taps were for today, 52% of opened
 * events were same-day and 84% within two days. "Today" therefore sits right
 * after the default, and the old seven weekday pills, which in a 30-day
 * window meant "every Monday this month", are gone.
 */
const WHEN_PILLS: { when: When; label: (now: Date) => string; scope: string }[] = [
    { when: 'week', label: () => 'This week', scope: 'this week' },
    { when: 'today', label: now => (laHour(now) >= 16 ? 'Tonight' : 'Today'), scope: 'today' },
    { when: 'tomorrow', label: () => 'Tomorrow', scope: 'tomorrow' },
    { when: 'weekend', label: () => 'Weekend', scope: 'this weekend' },
    { when: 'later', label: () => 'Later', scope: 'after this week' },
];
const SCOPE: Record<When, string> = {
    week: 'this week', today: 'today', tomorrow: 'tomorrow', weekend: 'this weekend',
    later: 'after this week', any: 'all upcoming',
};

const EXAMPLES: SearchSuggestion[] = [
    { kind: 'example', label: 'comedy tonight', value: 'comedy tonight' },
    { kind: 'example', label: 'free this weekend', value: 'free this weekend' },
    { kind: 'example', label: 'live music in echo park', value: 'live music in echo park' },
    { kind: 'example', label: 'dance party saturday night', value: 'dance party saturday night' },
    { kind: 'example', label: 'something chill for a date', value: 'something chill for a date' },
    { kind: 'example', label: 'near me', value: 'near me' },
];

/**
 * Rank within a single day: a pick leads, then anything with real artwork,
 * then the scout's score. Ordering was previously whatever Postgres returned,
 * which put a branded card fifth and the day's only pick fourth.
 */
function dayRank(item: PlacedItem): number {
    if (item.kind === 'recurring') {
        // No curation_level on recurring nights yet; rank them on artwork.
        return hasRealImage(item.data.venue_image) ? 1 : 2;
    }
    const e = item.data;
    if (e.curationLevel === 'ff_curated') return 0;
    return hasRealImage(e.image) ? 1 : 2;
}

// Recurring events use a different shape than one-off events. Project one into
// the Event shape so the map and the detail sheet can treat everything the same.
function recurringToEvent(re: RecurringEvent): Event {
    return {
        id: `recurring-${re.id}`,
        title: re.event_name,
        date: formatRecurringSchedule(re.day_of_week, re.start_time, re.end_time),
        location: `${re.venue_name}, ${re.neighborhood}`,
        venueName: re.venue_name,
        description: re.description || re.category,
        lat: re.lat,
        lng: re.lng,
        image: re.venue_image || '/placeholder.jpg',
        neighborhood: re.neighborhood,
        vibe: [re.category],
        url: re.venue_url,
    };
}

// Two events belong to the same series when the same show runs at the same
// venue on multiple dates. Titles are normalized so punctuation drift doesn't
// split a series in two.
function seriesKey(e: Event): string {
    const title = e.title.toLowerCase().replace(/[^a-z0-9]+/g, '');
    return `${title}@@${e.location}`;
}

// Same key shape for a recurring night, so a show that exists in BOTH tables
// (5 dated rows for "Tomorrow! w/ Ron Lynch" plus a recurring row) collapses
// to one card instead of two.
function recurringSeriesKey(re: RecurringEvent): string {
    const title = re.event_name.toLowerCase().replace(/[^a-z0-9]+/g, '');
    return `${title}@@${re.venue_name}, ${re.neighborhood}`;
}

// Tracks which images the current render has already used, so a repeated photo
// can be swapped for the branded card. Reset at the top of each render pass.
const seenImages = new Set<string>();

// A card standing in for one or more dates of the same show.
type Listing = ({
    kind: 'event';
    data: Event;
    /** How many dates this card represents in the current view. */
    dates: number;
    /** Last date in the run, for the "through …" note. */
    lastDate: string;
} | {
    kind: 'recurring';
    data: RecurringEvent;
    /** Extra weekday rows folded into this card. */
    extraDays: number;
}) & {
    /** YYYY-MM-DD this card next happens — both kinds sort against it. */
    sortDate: string;
    /** 0 pick, 1 has artwork, 2 branded card. Orders within a day. */
    rank: number;
    /**
     * Sold out shows stay listed but sink below everything you can still get
     * into on the same day. Removing them would misrepresent the night — a
     * festival week where five of fifteen shows sold out IS the week, and that
     * they went first is information. But a card you can't act on shouldn't sit
     * above four you can, which is where Sound & Fury week put Hardlore
     * Jeopardy: first card in the collection, gone before it opened.
     */
    soldOut: boolean;
};

const listingId = (l: Listing) => (l.kind === 'event' ? l.data.id : `recurring-${l.data.id}`);

/**
 * Collapse a run of dates into one card.
 *
 * CINEMA LAND is genuinely 30 dated rows (nightly through September) and
 * Superbloom is weekly — correct in the database, but as 30 identical cards
 * it buries everything else. Rules: one card per show per venue, representing
 * the SOONEST date in the current view, annotated with how many more there
 * are. Because it runs after filtering, a one-day view shows that day's date.
 */
function collapse(items: PlacedItem[]): Listing[] {
    // Plain object, not a Map: the dynamically imported <Map> component
    // above shadows the global Map constructor in this module.
    const bySeries: Record<string, { data: Event; dates: number; lastDate: string; sortDate: string; rank: number; soldOut: boolean }> = {};
    const order: string[] = [];
    const out: Listing[] = [];

    // Recurring nights first, so a dated event can supersede one: the events
    // row carries a real date, flyer and tickets link, which the recurring row
    // doesn't.
    const byRecurring: Record<string, { data: RecurringEvent; extraDays: number; sortDate: string; rank: number }> = {};
    const recurringOrder: string[] = [];
    for (const item of items) {
        if (item.kind !== 'recurring') continue;
        const key = recurringSeriesKey(item.data);
        const seen = byRecurring[key];
        if (!seen) {
            byRecurring[key] = { data: item.data, extraDays: 0, sortDate: item.sortDate, rank: dayRank(item) };
            recurringOrder.push(key);
        } else {
            // "33 Taps Happy Hour" is seven rows, one per weekday. The card
            // sits on whichever of them comes first.
            seen.extraDays += 1;
            if (item.sortDate < seen.sortDate) { seen.sortDate = item.sortDate; seen.data = item.data; }
        }
    }

    for (const item of items) {
        if (item.kind === 'recurring') continue;
        const key = seriesKey(item.data);
        // A dated event wins over the recurring row for the same show.
        if (byRecurring[key]) delete byRecurring[key];
        const seen = bySeries[key];
        if (!seen) {
            bySeries[key] = { data: item.data, dates: 1, lastDate: item.data.date, sortDate: item.sortDate, rank: dayRank(item), soldOut: item.data.soldOut === true };
            order.push(key);
        } else {
            seen.dates += 1;
            // Keep the earliest as the representative, track the latest.
            if (item.data.date < seen.data.date) { seen.data = item.data; seen.sortDate = item.sortDate; }
            if (item.data.date > seen.lastDate) seen.lastDate = item.data.date;
        }
    }

    for (const k of recurringOrder) {
        const v = byRecurring[k];
        if (v) out.push({ kind: 'recurring', data: v.data, extraDays: v.extraDays, sortDate: v.sortDate, rank: v.rank, soldOut: false });
    }
    for (const v of order.map(k => bySeries[k])) {
        out.push({ kind: 'event', data: v.data, dates: v.dates, lastDate: v.lastDate, sortDate: v.sortDate, rank: v.rank, soldOut: v.soldOut });
    }
    // Chronology is the spine — people plan by day, so a Friday show must
    // never sit above a Tuesday one. Within a day, availability, then
    // quality: a pick leads, then real artwork, then the scout's score, then
    // title so the order is stable between renders.
    out.sort((a, b) => {
        if (a.sortDate !== b.sortDate) return a.sortDate < b.sortDate ? -1 : 1;
        // Availability outranks curation on purpose: a sold-out pick is still
        // something you can't do tonight.
        if (a.soldOut !== b.soldOut) return a.soldOut ? 1 : -1;
        if (a.rank !== b.rank) return a.rank - b.rank;
        const sa = a.kind === 'event' ? (a.data.vibeScore ?? 0) : 0;
        const sb = b.kind === 'event' ? (b.data.vibeScore ?? 0) : 0;
        if (sa !== sb) return sb - sa;
        const ta = a.kind === 'event' ? a.data.title : a.data.event_name;
        const tb = b.kind === 'event' ? b.data.title : b.data.event_name;
        return (ta || '').localeCompare(tb || '');
    });
    return out;
}

/** Keys of understood pieces the person removed. Survives further typing, so
 *  a removed "Tonight" doesn't spring back on the next keystroke. */
function applyDismissed(i: SearchIntent, d: Set<string>): SearchIntent {
    if (!d.size) return i;
    return {
        ...i,
        range: d.has('range') ? null : i.range,
        weekdays: d.has('weekdays') ? null : i.weekdays,
        timeOfDay: d.has('time') ? null : i.timeOfDay,
        free: d.has('free') ? false : i.free,
        maxPrice: d.has('price') ? null : i.maxPrice,
        nearMe: d.has('near') ? false : i.nearMe,
        neighborhoods: d.has('places') ? [] : i.neighborhoods.filter(n => !d.has(`place:${n}`)),
        topics: i.topics.filter(t => !d.has(`topic:${t}`)),
        terms: i.terms.filter(t => !d.has(`term:${t}`)),
    };
}

type Geo = { state: 'idle' | 'locating' | 'ok' | 'denied'; coords?: { lat: number; lng: number } };

export default function HomeClient({
    initialEvents, recurringEvents = [], initialNeighborhood,
    initialCollection, collections = [],
}: HomeClientProps) {
    // Pinned for the life of the page so a session that crosses midnight
    // doesn't reshuffle under someone's thumb.
    const [today] = useState(todayIso);
    const [now] = useState(() => new Date());

    const [when, setWhen] = useState<When>('week');
    // While searching, the time pills drive this instead. Null = any date: a
    // search for an artist has to find them even when they play in January.
    const [searchWhen, setSearchWhen] = useState<When | null>(null);
    const [query, setQuery] = useState('');
    const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
    const [topicChip, setTopicChip] = useState<string | null>(null);
    const [neighborhoodFilter, setNeighborhoodFilter] = useState<string | null>(initialNeighborhood ?? null);
    const [collectionFilter, setCollectionFilter] = useState<string | null>(initialCollection ?? null);
    const [picksOnly, setPicksOnly] = useState(false);
    const [geo, setGeo] = useState<Geo>({ state: 'idle' });
    const activeCollection = collections.find(c => c.slug === collectionFilter) ?? null;

    const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
    const [detailEvent, setDetailEvent] = useState<Event | null>(null);
    const [detailContext, setDetailContext] = useState<Record<string, unknown> | undefined>();
    const [mobileTab, setMobileTab] = useState<'list' | 'map'>('list');

    // ---- AI reading --------------------------------------------------------
    const [aiReadings, setAiReadings] = useState<Record<string, AiReading>>({});
    const [aiPending, setAiPending] = useState<string | null>(null);
    const [aiIgnored, setAiIgnored] = useState<Set<string>>(() => new Set());
    // The endpoint answered "not configured": stop asking for this visit.
    const [aiUnavailable, setAiUnavailable] = useState(false);
    // Each query is sent at most once per visit, answered or not, so a
    // failing endpoint can't be retried in a loop by the debounce below.
    const aiAsked = useRef<Set<string>>(new Set());

    /**
     * Record a filter change. `enabled: false` on a clear is deliberate:
     * going back to the default is as informative as narrowing away from it.
     */
    const trackFilter = (filter: string, value: string | null) =>
        capture('filter_used', { filter, value: value ?? 'all', enabled: value !== null });

    // ---- Data --------------------------------------------------------------
    const baseItems = useMemo(() => toBaseItems(initialEvents, recurringEvents), [initialEvents, recurringEvents]);

    const knownNeighborhoods = useMemo(() => {
        const set = new Set<string>();
        for (const i of baseItems) if (i.data.neighborhood && i.data.neighborhood !== 'Unknown') set.add(i.data.neighborhood);
        return Array.from(set).sort();
    }, [baseItems]);

    // ---- URL state: shareable, and the back button undoes a search ---------
    const hydrated = useRef(false);
    useEffect(() => {
        const p = new URLSearchParams(window.location.search);
        const q = p.get('q');
        const w = p.get('when') as When | null;
        if (q) setQuery(q.slice(0, 160));
        if (w && WHEN_PILLS.some(x => x.when === w)) setWhen(w);
        hydrated.current = true;
    }, []);
    useEffect(() => {
        if (!hydrated.current) return;
        const t = setTimeout(() => {
            const url = new URL(window.location.href);
            const set = (k: string, v: string | null) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k));
            set('q', query.trim() || null);
            set('when', when !== 'week' ? when : null);
            if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url.href);
        }, 400);
        return () => clearTimeout(t);
    }, [query, when]);

    // ---- Search intent -----------------------------------------------------
    const q = query.trim();
    const qKey = normalize(q);
    const searching = q.length > 0;

    const localIntent = useMemo(() => parseQuery(q, knownNeighborhoods, today), [q, knownNeighborhoods, today]);
    const aiReading = !aiIgnored.has(qKey) ? aiReadings[qKey] : undefined;
    const rawIntent = useMemo(
        () => (aiReading ? mergeReading(localIntent, aiReading, knownNeighborhoods) : localIntent),
        [localIntent, aiReading, knownNeighborhoods],
    );
    const searchIntent = useMemo(() => applyDismissed(rawIntent, dismissed), [rawIntent, dismissed]);

    // Clearing the box resets everything the search was holding.
    useEffect(() => {
        if (!searching) { setDismissed(new Set()); setSearchWhen(null); }
    }, [searching]);

    // Location is only asked for once someone types "near me" — never on load.
    useEffect(() => {
        if (!searchIntent.nearMe || geo.state !== 'idle') return;
        if (!('geolocation' in navigator)) { setGeo({ state: 'denied' }); return; }
        setGeo({ state: 'locating' });
        navigator.geolocation.getCurrentPosition(
            pos => setGeo({ state: 'ok', coords: { lat: pos.coords.latitude, lng: pos.coords.longitude } }),
            () => setGeo({ state: 'denied' }),
            { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
        );
    }, [searchIntent.nearMe, geo.state]);

    // The full intent the feed is filtered by: search + category chip + area.
    const intent = useMemo<SearchIntent>(() => {
        const i = { ...searchIntent, topics: [...searchIntent.topics] };
        if (topicChip && !i.topics.includes(topicChip)) i.topics.push(topicChip);
        // A place typed into search outranks the page's own area: someone on
        // /echo-park who types "silver lake" means Silver Lake.
        if (!i.neighborhoods.length && neighborhoodFilter) i.neighborhoods = [neighborhoodFilter];
        return i;
    }, [searchIntent, topicChip, neighborhoodFilter]);

    // ---- Time window -------------------------------------------------------
    const effectiveWhen: When = picksOnly || collectionFilter
        ? 'any'
        : searching ? (searchWhen ?? 'any') : when;
    const range = intent.range ?? whenRange(effectiveWhen, today);
    const scopeLabel = intent.range ? rangeLabel(intent.range, today).toLowerCase() : SCOPE[effectiveWhen];

    const filterOpts = useCallback((r: typeof range, i: SearchIntent): FilterOptions => ({
        range: r,
        // Weekly nights are already in this week; repeating them under
        // "later" would bury the one-offs that tab exists for.
        includeRecurring: !(r.from >= addDays(today, 7)) && !picksOnly,
        intent: i,
        near: i.nearMe && geo.state === 'ok' ? geo.coords! : null,
        collection: collectionFilter,
        picksOnly,
    }), [today, picksOnly, collectionFilter, geo]);

    const result = useMemo(
        () => filterItems(baseItems, filterOpts(range, intent)),
        // range is derived from primitives below; listing them keeps this stable.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [baseItems, filterOpts, range.from, range.to, intent],
    );

    // The same search without the model, to decide whether to ask it at all.
    const localResult = useMemo(() => {
        if (!aiReading) return result;
        const li = { ...applyDismissed(localIntent, dismissed) };
        return filterItems(baseItems, filterOpts(li.range ?? whenRange(effectiveWhen, today), li));
    }, [aiReading, result, localIntent, dismissed, baseItems, filterOpts, effectiveWhen, today]);

    const listings = useMemo(() => collapse(result.items), [result.items]);

    // ---- Ask the model, only when the words weren't understood --------------
    /**
     * The local parser fully explains most searches ("comedy tonight in silver
     * lake" is three recognized pieces and nothing left over), and a model
     * adds only latency there. It's asked when words were left unexplained
     * and they found nothing, or when there are several of them: that's what
     * a roundabout ask looks like.
     */
    const needsAi = searching && !aiUnavailable && !aiIgnored.has(qKey) && !aiReadings[qKey] && !aiAsked.current.has(qKey)
        && (localIntent.terms.length >= 2
            || (localResult.textual && (localResult.fallback || localResult.items.length === 0)));

    const askAi = useCallback(async (text: string, key: string) => {
        if (aiAsked.current.has(key)) return;
        aiAsked.current.add(key);
        setAiPending(key);
        try {
            const res = await fetch(`/api/search?q=${encodeURIComponent(text)}&today=${today}`);
            if (res.status === 503) { setAiUnavailable(true); return; }
            if (!res.ok) return;
            const reading = sanitizeReading(await res.json());
            setAiReadings(prev => ({ ...prev, [key]: reading }));
        } catch {
            /* offline or aborted: the local results stand */
        } finally {
            setAiPending(p => (p === key ? null : p));
        }
    }, [today]);

    useEffect(() => {
        if (!needsAi || aiPending === qKey) return;
        const t = setTimeout(() => askAi(q, qKey), 700);
        return () => clearTimeout(t);
    }, [needsAi, q, qKey, aiPending, askAi]);

    const aiState: AiState = aiPending === qKey ? 'thinking' : aiReading ? 'ready' : aiUnavailable ? 'off' : 'idle';

    // ---- Tracking: one event per settled search ------------------------------
    const lastTracked = useRef('');
    const trackSearch = useCallback((how: 'pause' | 'enter' | 'pick') => {
        if (!searching) return;
        const sig = `${qKey}|${aiReading ? 'ai' : ''}`;
        if (sig === lastTracked.current) return;
        lastTracked.current = sig;
        capture('search_used', {
            query: q.slice(0, 160),
            how,
            results: listings.length,
            exact: !result.fallback,
            ai: Boolean(aiReading),
            understood: {
                range: Boolean(intent.range), places: intent.neighborhoods.length, topics: intent.topics,
                terms: intent.terms.length, free: intent.free, maxPrice: intent.maxPrice, nearMe: intent.nearMe,
                timeOfDay: intent.timeOfDay,
            },
            scope: scopeLabel,
        });
    }, [searching, qKey, q, aiReading, listings.length, result.fallback, intent, scopeLabel]);

    useEffect(() => {
        if (!searching || aiPending === qKey) return;
        const t = setTimeout(() => trackSearch('pause'), 1500);
        return () => clearTimeout(t);
    }, [searching, qKey, aiPending, trackSearch]);

    // ---- Chips: what the search understood, each removable -------------------
    const dismiss = (key: string) => setDismissed(prev => new Set(prev).add(key));
    const chips: UnderstoodChip[] = useMemo(() => {
        const out: UnderstoodChip[] = [];
        const i = searchIntent;
        // "Tonight" already says evening; one chip, and removing it clears both.
        const tonight = i.range?.label === 'Tonight' && i.timeOfDay === 'evening';
        if (i.range) out.push({ key: 'range', label: i.range.label ?? rangeLabel(i.range, today), onRemove: () => { dismiss('range'); if (tonight) dismiss('time'); } });
        if (i.weekdays) out.push({ key: 'weekdays', label: i.weekdays.map(d => `${DAY_NAMES[d]}s`).join(', '), onRemove: () => dismiss('weekdays') });
        if (i.timeOfDay && !tonight) out.push({ key: 'time', label: i.timeOfDay === 'late' ? 'Late night' : i.timeOfDay, onRemove: () => dismiss('time') });
        if (i.nearMe) {
            const label = geo.state === 'locating' ? 'Near me · locating…' : geo.state === 'denied' ? 'Near me · location off' : `Within ${NEAR_ME_KM} km`;
            out.push({ key: 'near', label, onRemove: () => dismiss('near') });
        }
        if (i.neighborhoods.length > 3) out.push({ key: 'places', label: `${i.neighborhoods.length} areas`, onRemove: () => dismiss('places') });
        else for (const n of i.neighborhoods) out.push({ key: `place:${n}`, label: n, onRemove: () => dismiss(`place:${n}`) });
        for (const t of i.topics) out.push({ key: `topic:${t}`, label: TOPIC_BY_KEY[t]?.label ?? t, onRemove: () => dismiss(`topic:${t}`) });
        if (i.free) out.push({ key: 'free', label: 'Free', onRemove: () => dismiss('free') });
        if (i.maxPrice !== null) out.push({ key: 'price', label: `Under $${i.maxPrice}`, onRemove: () => dismiss('price') });
        for (const t of i.terms) out.push({ key: `term:${t}`, label: `“${t}”`, onRemove: () => dismiss(`term:${t}`) });
        return out;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchIntent, geo.state, today]);

    // ---- Suggestions under the box ------------------------------------------
    const suggestions: SearchSuggestion[] = useMemo(() => {
        if (!q) return EXAMPLES;
        const out: SearchSuggestion[] = [];
        const lastWords = tokenize(q).slice(-3);
        const tails = lastWords.map((_, k) => compact(lastWords.slice(k).join(' '))).filter(s => s.length >= 2);
        const startsLike = (name: string) => tails.some(t => compact(name).startsWith(t));
        const counts: Record<string, number> = {};
        for (const it of baseItems) counts[it.data.neighborhood] = (counts[it.data.neighborhood] ?? 0) + 1;
        for (const n of knownNeighborhoods) {
            if (out.length >= 3) break;
            if (startsLike(n) && !intent.neighborhoods.includes(n)) out.push({ kind: 'place', label: n, value: n, sub: `${counts[n] ?? 0} upcoming` });
        }
        const venues = new Set<string>();
        for (const it of baseItems) {
            if (venues.size >= 3) break;
            const v = it.kind === 'event' ? (it.data.venueName ?? '') : it.data.venue_name;
            if (v && !venues.has(v) && startsLike(v)) { venues.add(v); out.push({ kind: 'venue', label: v, value: v, sub: it.data.neighborhood }); }
        }
        if (result.textual) {
            const top = [...result.items].sort((a, b) => b.score - a.score).slice(0, 5);
            for (const it of top) {
                const ev = it.kind === 'event' ? it.data : recurringToEvent(it.data);
                out.push({ kind: 'event', label: ev.title, eventId: ev.id, sub: dayHeading(it.sortDate, today, now) });
            }
        }
        return out;
    }, [q, baseItems, knownNeighborhoods, intent.neighborhoods, result, today, now]);

    // ---- Opening a listing ---------------------------------------------------
    const openEvent = (event: Event, surface: string, position: number | null, sortDate?: string) => {
        setDetailContext({
            surface,
            position,
            daysAhead: sortDate ? daysBetween(today, sortDate) : null,
            scope: scopeLabel,
            searching,
            query: searching ? q.slice(0, 160) : undefined,
            topic: topicChip ?? undefined,
        });
        setDetailEvent(event);
    };

    const onPickSuggestion = (s: SearchSuggestion) => {
        if (s.kind === 'event' && s.eventId) {
            const it = result.items.find(i => (i.kind === 'event' ? i.data.id : `recurring-${i.data.id}`) === s.eventId);
            if (it) {
                trackSearch('pick');
                openEvent(it.kind === 'event' ? it.data : recurringToEvent(it.data), 'search_suggestion', null, it.sortDate);
            }
            return;
        }
        if (s.value) setQuery(s.value);
    };

    const onSubmit = (text: string) => {
        const t = text.trim();
        if (!t) return;
        trackSearch('enter');
        if (needsAi) askAi(t, normalize(t));
        setMobileTab('list');
    };

    // ---- Picks strip -----------------------------------------------------------
    /**
     * Picks in the next seven days. Same window as the default feed, so the
     * strip and the list below it describe one week rather than two. Scoped
     * to the neighborhood when a /[neighborhood] page is in view.
     */
    const weekPicks = useMemo(() => {
        const to = addDays(today, 6);
        return initialEvents
            .filter(e => e.curationLevel === 'ff_curated'
                && (!neighborhoodFilter || e.neighborhood === neighborhoodFilter)
                && e.date >= today && e.date <= to)
            .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    }, [initialEvents, neighborhoodFilter, today]);

    const pickCount = useMemo(
        () => initialEvents.filter(e => e.curationLevel === 'ff_curated'
            && (!neighborhoodFilter || e.neighborhood === neighborhoodFilter)).length,
        [initialEvents, neighborhoodFilter],
    );

    const showPicksStrip = weekPicks.length > 0 && !searching && when === 'week' && !picksOnly
        && !collectionFilter && !topicChip;

    // ---- Map -------------------------------------------------------------------
    const mapEvents: Event[] = useMemo(
        () => listings.map(l => (l.kind === 'event' ? l.data : recurringToEvent(l.data))),
        [listings],
    );
    /**
     * In a multi-day view, today's venues stand out and the rest fade. The
     * map has no time axis of its own, so a pin used to be equally loud
     * whether it was tonight or three weeks out.
     */
    const highlightIds = useMemo(() => {
        if (range.from === range.to) return null;
        const ids = new Set(listings.filter(l => l.sortDate === today).map(listingId));
        return ids.size && ids.size < listings.length ? ids : null;
    }, [listings, range.from, range.to, today]);

    const handleMarkerClick = (id: string) => {
        setSelectedEventId(id);
        const element = document.getElementById(`home-${id}`);
        if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    // ---- Empty state: point at the nearest window that has something ----------
    const alternatives = useMemo(() => {
        if (listings.length) return [];
        const out: { when: When; label: string; count: number }[] = [];
        const i = { ...intent, range: null };
        for (const w of ['today', 'tomorrow', 'week', 'later', 'any'] as When[]) {
            if (w === effectiveWhen && !intent.range) continue;
            const n = collapse(filterItems(baseItems, filterOpts(whenRange(w, today), i)).items).length;
            if (n) out.push({ when: w, label: SCOPE[w], count: n });
        }
        return out.slice(0, 3);
    }, [listings.length, intent, effectiveWhen, baseItems, filterOpts, today]);

    const chooseWhen = (w: When) => {
        if (intent.range) dismiss('range');
        if (searching) setSearchWhen(w === 'any' ? null : w);
        else setWhen(w);
        setPicksOnly(false);
        trackFilter('when', w);
    };

    // ---- Controls -------------------------------------------------------------
    const activeWhen: When | null = intent.range || picksOnly || collectionFilter ? null : effectiveWhen;
    const timePills: PillSpec[] = [
        ...(searching ? [{ key: 'any', label: 'Any date', active: activeWhen === 'any', onClick: () => chooseWhen('any') }] : []),
        ...WHEN_PILLS.map(p => ({
            key: p.when,
            label: p.label(now),
            active: activeWhen === p.when,
            emphasize: p.when === 'today',
            onClick: () => chooseWhen(p.when),
        })),
        // Only offered once picks exist, so it can't be tapped into an empty view.
        ...(pickCount > 0
            ? [{ key: '__picks', label: '★ FF Picks', active: picksOnly, emphasize: true, onClick: () => { setPicksOnly(!picksOnly); trackFilter('picks', picksOnly ? null : 'on'); } }]
            : []),
        // Only rendered while a collection has events still to come, so the
        // pill removes itself the day after the last show.
        ...collections.map(c => ({
            key: `__c_${c.slug}`,
            label: `${c.label} (${c.count})`,
            active: collectionFilter === c.slug,
            emphasize: true,
            onClick: () => {
                const next = collectionFilter === c.slug ? null : c.slug;
                setCollectionFilter(next);
                trackFilter('collection', next);
            },
        })),
    ];

    const topicPills: PillSpec[] = CHIP_TOPICS.map(t => {
        const fromSearch = searchIntent.topics.includes(t.key);
        return {
            key: t.key,
            label: t.label,
            active: topicChip === t.key || fromSearch,
            onClick: () => {
                if (fromSearch) { dismiss(`topic:${t.key}`); if (topicChip === t.key) setTopicChip(null); return; }
                const next = topicChip === t.key ? null : t.key;
                setTopicChip(next);
                trackFilter('topic', next);
            },
        };
    });

    // ---- Render -------------------------------------------------------------
    let cardIndex = -1;
    let lastDay = '';
    const dayCounts: Record<string, number> = {};
    for (const l of listings) dayCounts[l.sortDate] = (dayCounts[l.sortDate] ?? 0) + 1;
    const showDayHeaders = !(range.from === range.to);

    return (
        <div className={styles.main}>
            {/* Mobile tab bar */}
            <div className={styles.tabBar}>
                <button
                    className={`${styles.tabButton} ${mobileTab === 'list' ? styles.tabActive : ''}`}
                    onClick={() => { setMobileTab('list'); trackFilter('view', 'list'); }}
                >
                    Events
                </button>
                <button
                    className={`${styles.tabButton} ${mobileTab === 'map' ? styles.tabActive : ''}`}
                    onClick={() => { setMobileTab('map'); trackFilter('view', 'map'); }}
                >
                    Map
                </button>
            </div>

            <div className={styles.splitLayout}>
                {/* Left: Unified event list */}
                <div className={`${styles.listContainer} ${mobileTab !== 'list' ? styles.hiddenMobile : ''}`}>
                    <header className={styles.header}>
                        {/* Names the area when one is in view. On a
                            /[neighborhood] landing page this is the first thing
                            someone arriving from a printed flyer reads, and it
                            has to confirm they're in the right place. */}
                        <h1 className={`${styles.title} font-space-grotesk`}>
                            What&apos;s happening{neighborhoodFilter && !searchIntent.neighborhoods.length ? ` in ${neighborhoodFilter}` : ''}
                        </h1>

                        <div className="mt-[10px]">
                            <SmartSearch
                                value={query}
                                onChange={setQuery}
                                onSubmit={onSubmit}
                                onPick={onPickSuggestion}
                                suggestions={suggestions}
                                chips={chips}
                                aiState={aiState}
                                aiSummary={aiReading?.summary || null}
                                onDismissAi={() => setAiIgnored(prev => new Set(prev).add(qKey))}
                                resultCount={listings.length}
                            />
                        </div>

                        {/* Time first: it's the question nearly every visit
                            is asking. */}
                        <FilterPillRow className="mt-[12px]" aria-label="When" pills={timePills} />
                        <FilterPillRow className="mt-[8px]" aria-label="Kind of event" pills={topicPills} />

                        {/* Says what's actually on screen. */}
                        <p className="font-space-mono uppercase text-[11px] tracking-[-0.44px] text-black/55 mt-[12px]">
                            <span className="text-ink font-bold">{listings.length}</span>
                            {listings.length === 1 ? ' event' : ' events'}
                            {picksOnly ? ' · FF Picks' : ` · ${scopeLabel}`}
                            {intent.neighborhoods.length === 1 ? ` · ${intent.neighborhoods[0]}` : intent.neighborhoods.length > 1 ? ` · ${intent.neighborhoods.length} areas` : intent.nearMe && geo.state === 'ok' ? ' · near you' : ' · across LA'}
                            {activeCollection ? ` · ${activeCollection.label}` : ''}
                        </p>

                        {/* An area page is an entry point, not a cage. The
                            neighborhood row is gone (13 people used it in
                            3.5 months), so this is the way out, and typing
                            another place works too. */}
                        {neighborhoodFilter && !searchIntent.neighborhoods.length && (
                            <button
                                type="button"
                                onClick={() => { setNeighborhoodFilter(null); trackFilter('neighborhood', null); }}
                                className="inline-block mt-[6px] font-space-mono uppercase text-[11px] tracking-[-0.44px] text-brand underline-offset-4 hover:underline"
                            >
                                ← everything across LA
                            </button>
                        )}
                    </header>

                    {listings.length > 0 ? (<>
                        {/* Picks lead as their own section rather than pinned
                            into the feed, where they'd break the timeline. */}
                        {showPicksStrip && (
                            <section className={styles.picksStrip}>
                                <div className={styles.picksHeader}>
                                    <h2 className={styles.picksTitle}>★ This week&rsquo;s picks</h2>
                                    <button className={styles.picksAll} onClick={() => { setPicksOnly(true); trackFilter('picks', 'on'); }}>
                                        see all {pickCount} →
                                    </button>
                                </div>
                                <div className={styles.picksRow}>
                                    {weekPicks.map((e, i) => (
                                        <div key={`pick-${e.id}`} className={styles.picksItem}>
                                            <EventCard2
                                                event={e}
                                                compact
                                                onClick={() => openEvent(e, 'picks', i, e.date)}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}

                        {result.fallback && (
                            <p className={styles.fallbackNote}>
                                No exact match for “{q}”. Closest:
                            </p>
                        )}

                        <div className={`${styles.grid} stagger-in`}>
                            {(() => { seenImages.clear(); return null; })()}
                            {listings.map((item) => {
                                cardIndex += 1;
                                const position = cardIndex;
                                const header = showDayHeaders && item.sortDate !== lastDay ? (
                                    <h2 className={styles.dayHeader}>
                                        <span className={item.sortDate === today ? 'text-brand' : ''}>
                                            {dayHeading(item.sortDate, today, now)}
                                        </span>
                                        {dayHeading(item.sortDate, today, now) !== shortDate(item.sortDate) && (
                                            <span className={styles.dayDate}>{shortDate(item.sortDate)}</span>
                                        )}
                                        <span className={styles.dayCount}>{dayCounts[item.sortDate]}</span>
                                    </h2>
                                ) : null;
                                lastDay = item.sortDate;

                                if (item.kind === 'event') {
                                    const event = item.data;
                                    // Second and later appearances of the SAME
                                    // picture fall back to the branded card. A
                                    // flyer is exempt: a series poster covers
                                    // several dates on purpose.
                                    const dup = hasRealImage(event.image)
                                        && !event.imageIsFlyer
                                        && seenImages.has(event.image);
                                    if (hasRealImage(event.image)) seenImages.add(event.image);
                                    return (
                                        <Fragment key={event.id}>
                                        {header}
                                        <EventCard2
                                            id={`home-${event.id}`}
                                            event={event}
                                            isActive={selectedEventId === event.id}
                                            forcePlaceholder={dup}
                                            seriesDates={item.dates}
                                            seriesLastDate={item.lastDate}
                                            onClick={() => openEvent(event, 'feed', position, item.sortDate)}
                                        />
                                        </Fragment>
                                    );
                                }
                                const re = item.data;
                                const mapId = `recurring-${re.id}`;
                                return (
                                    <Fragment key={mapId}>
                                    {header}
                                    <RecurringEventCard
                                        id={`home-${mapId}`}
                                        event={re}
                                        extraDays={item.extraDays}
                                        onClick={() => openEvent(recurringToEvent(re), 'feed', position, item.sortDate)}
                                    />
                                    </Fragment>
                                );
                            })}
                        </div>
                        {/* The week is a default, not a wall: 18% of venue
                            click-throughs were for events one to four weeks out. */}
                        {!searching && when === 'week' && !picksOnly && !collectionFilter && (
                            <button type="button" className={styles.laterLink} onClick={() => chooseWhen('later')}>
                                What&apos;s on after this week →
                            </button>
                        )}
                    </>) : (
                        <div className={styles.noResults}>
                            <h3 className="font-space-mono uppercase tracking-[-0.44px]">
                                {searching ? <>nothing for “{q}” {scopeLabel === 'all upcoming' ? 'coming up' : scopeLabel}.</> : 'nothing on this filter. criminal.'}
                            </h3>
                            {alternatives.length > 0 ? (
                                <div className="mt-[12px] flex flex-wrap justify-center gap-[8px]">
                                    {alternatives.map(a => (
                                        <button key={a.when} type="button" className={styles.altPill} onClick={() => chooseWhen(a.when)}>
                                            {a.count} {a.label} →
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <p className="font-space-mono text-sm text-black/55 mt-1">
                                    {searching ? 'try fewer words, or another spelling.' : 'try another day — or be the one who posts something.'}
                                </p>
                            )}
                            {searching && (
                                <button type="button" onClick={() => setQuery('')} className="mt-[14px] font-space-mono uppercase text-[11px] tracking-[-0.44px] text-brand underline underline-offset-4">
                                    clear search
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Right: Map */}
                <div className={`${styles.mapContainer} ${mobileTab !== 'map' ? styles.hiddenMobile : ''}`}>
                    <div className={styles.mapWrapper}>
                        <Map
                            events={mapEvents}
                            selectedEventId={selectedEventId}
                            onMarkerClick={handleMarkerClick}
                            onEventOpen={e => openEvent(e, 'map', null, e.id.startsWith('recurring-') ? undefined : e.date)}
                            resizeSignal={mobileTab}
                            highlightIds={highlightIds}
                        />
                        {highlightIds && (
                            <div className={styles.mapLegend} aria-hidden>
                                <span><i className={styles.legendHot} />{dayHeading(today, today, now)}</span>
                                <span><i className={styles.legendDim} />Later</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <EventDetailSheet event={detailEvent} openContext={detailContext} onClose={() => setDetailEvent(null)} />
        </div>
    );
}
