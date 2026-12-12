import 'server-only';
import { supabase } from '@/lib/supabase';
import { Event, formatPrice } from '@/features/frequent-flyer/data/events';
import { GuideWithItems } from '@/features/frequent-flyer/types/guides';
import { PUBLISHED_GUIDE_SLUGS } from '@/features/frequent-flyer/data/guides';
import { RecurringEvent } from '@/features/frequent-flyer/data/recurringEvents';
import { venueSlug } from '@/lib/venues';

/** Today's date (YYYY-MM-DD) in LA — event dates are LA-local, server may be UTC. */
function todayInLA(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
}

/**
 * One events row (with its joined venue) → the client Event shape.
 *
 * Shared by the feed, the event page and the venue page, so the three can't
 * drift on what an event looks like.
 */
function toEvent(e: any): Event {
    return {
        id: e.id,
        title: e.event_name,
        date: e.event_date,
        startTime: e.start_time || null,
        endTime: e.end_time || null,
        location: `${e.venues?.name || 'Unknown'}, ${e.venues?.neighborhood || 'LA'}`,
        // The venue's own name, unjoined from the neighborhood, so a listing
        // can link to /venue/<slug> without parsing `location` apart.
        venueName: e.venues?.name || undefined,
        // Street address where the venue has one: schema.org PostalAddress
        // and the pin's "open in maps" link.
        venueAddress: e.venues?.address || null,
        // metadata.description is the public listing copy. metadata.justification
        // is the scout's INTERNAL vibe-score rationale — it used to be shown here,
        // which is why descriptions read as AI commentary about the event rather
        // than about what actually happens. Never surface it.
        description: e.metadata?.description || 'No description available',
        price: formatPrice(e.metadata?.price),
        // Never invent coordinates: an un-geocoded venue is skipped on the
        // map, not dropped onto a downtown default.
        lat: e.venues?.lat ?? null,
        lng: e.venues?.lng ?? null,
        // Flyer first; then a real photo of the venue the event is at (honest
        // and relevant, unlike the stock art the old image search produced);
        // the branded typographic card is the floor.
        image: e.flyer_url || e.venues?.image_url || '/placeholder.jpg',
        // Distinguishes the event's own artwork from a venue photo standing in
        // for one — the feed dedupes the second and must not dedupe the first.
        imageIsFlyer: Boolean(e.flyer_url),
        neighborhood: e.venues?.neighborhood || 'Unknown',
        // The venue's public handle. Collected on the submit form and in
        // /admin, but it had never been sent to the client, so nothing
        // could show it.
        venueInstagram: e.venues?.instagram_handle || null,
        vibe: e.event_vibe ? [e.event_vibe] : ['Event'],
        // Prefer the event's own page (scraped source_url) over the venue calendar.
        url: e.source_url || e.venues?.url,
        curationLevel: e.curation_level || 'scraped',
        vibeScore: typeof e.metadata?.vibe_score === 'number' ? e.metadata.vibe_score : null,
        // A time-boxed grouping (a festival week, an art walk). Null for the
        // vast majority of events, which is the point — it only exists while
        // something is on.
        collection: e.metadata?.collection || null,
        collectionLabel: e.metadata?.collection_label || null,
        soldOut: e.metadata?.sold_out === true,
    };
}

/** One recurring_events row (with its joined venue) → RecurringEvent. */
function toRecurringEvent(e: any): RecurringEvent {
    return {
        id: e.id,
        event_name: e.event_name,
        category: e.category,
        day_of_week: e.day_of_week,
        start_time: e.start_time,
        end_time: e.end_time,
        recurrence: e.recurrence,
        description: e.description,
        venue_name: e.venues?.name || 'Unknown',
        neighborhood: e.venues?.neighborhood || 'Unknown',
        // The venue's public handle. Collected on the submit form and in
        // /admin, but it had never been sent to the client, so nothing
        // could show it.
        venueInstagram: e.venues?.instagram_handle || null,
        // Never invent coordinates: an un-geocoded venue is skipped on the
        // map, not dropped onto a downtown default.
        lat: e.venues?.lat ?? null,
        lng: e.venues?.lng ?? null,
        venue_url: e.venues?.url,
        // A per-night image beats a generic venue photo: a mahjong table says
        // what Mahjong Monday is, where one bar shot has to stand in for every
        // night the room runs. Falls back to the venue photo, then to the
        // branded card.
        venue_image: e.metadata?.image_url || e.venues?.image_url,
    };
}

export async function getEvents(): Promise<Event[]> {
    const { data, error } = await supabase
        .from('events')
        .select(`
      id,
      event_name,
      event_date,
      start_time,
      end_time,
      event_vibe,
      flyer_url,
      source_url,
      curation_level,
      metadata,
      venues (
        name,
        neighborhood,
        address,
        lat,
        lng,
        url,
        image_url,
        instagram_handle
      )
    `)
        .order('event_date', { ascending: true })
        .eq('status', 'approved')
        // Auto-expiry: past events fall out of the feed without manual cleanup.
        .gte('event_date', todayInLA());

    if (error) {
        console.error('Error fetching events:', error);
        return [];
    }

    return data.map(toEvent);
}

// Single approved event by id — backs the shareable /event/[id] page.
export async function getEventById(id: string): Promise<Event | null> {
    const { data, error } = await supabase
        .from('events')
        .select(`
      id,
      event_name,
      event_date,
      start_time,
      end_time,
      event_vibe,
      flyer_url,
      source_url,
      curation_level,
      metadata,
      venues (
        name,
        neighborhood,
        address,
        lat,
        lng,
        url,
        image_url,
        instagram_handle
      )
    `)
        .eq('id', id)
        .eq('status', 'approved')
        .maybeSingle();

    if (error || !data) return null;

    // The bill, in the order it's printed. A second round trip rather than a
    // nested select so the feed's 300-card query stays untouched — only this
    // page needs it, and only to fill schema.org `performer`.
    const { data: bill } = await supabase
        .from('event_talent')
        .select('bill_order, talent ( name )')
        .eq('event_id', id)
        .order('bill_order');

    const performers = ((bill || []) as any[])
        .map(r => (r.talent?.name || '').trim())
        .filter(Boolean);

    const e: any = data;
    return { performers, ...toEvent(e) };
}

export async function getVenues() {
    const { data, error } = await supabase
        .from('venues')
        .select('*');

    if (error) {
        console.error('Error fetching venues:', error);
        return [];
    }
    return data || [];
}

export type CollectionSummary = {
    /** URL slug, e.g. "sound-and-fury". */
    slug: string;
    /** Display name, e.g. "Sound & Fury". */
    label: string;
    /** Upcoming events carrying the tag. */
    count: number;
    /** Last date in the run — the day the collection stops existing. */
    lastDate: string;
};

/**
 * Collections with something still upcoming.
 *
 * A collection is a named, time-boxed grouping — a festival week, an art walk.
 * Because this only ever looks at events from today forward, a collection
 * appears when its first event is added and vanishes the day after its last
 * one, with nothing to remember to switch off. That self-expiry is the whole
 * reason it's a tag on events rather than a table someone has to maintain.
 */
export async function getCollections(): Promise<CollectionSummary[]> {
    const { data, error } = await supabase
        .from('events')
        .select('event_date, metadata')
        .eq('status', 'approved')
        .gte('event_date', todayInLA());

    if (error) {
        console.error('Error fetching collections:', error);
        return [];
    }

    const tally = new Map<string, CollectionSummary>();
    for (const row of (data || []) as any[]) {
        const slug = row.metadata?.collection;
        if (!slug) continue;
        const cur = tally.get(slug) ?? {
            slug,
            label: row.metadata?.collection_label || slug,
            count: 0,
            lastDate: row.event_date,
        };
        cur.count += 1;
        if (row.event_date > cur.lastDate) cur.lastDate = row.event_date;
        tally.set(slug, cur);
    }

    return [...tally.values()].sort((a, b) => b.count - a.count);
}

export type NeighborhoodSummary = {
    /** The canonical name as venues store it, e.g. "Echo Park". */
    name: string;
    /** Upcoming one-off events. */
    events: number;
    /** Approved recurring nights. */
    recurring: number;
};

/**
 * Neighborhoods that currently have something to show, with counts.
 *
 * Backs the /[neighborhood] routes and their sitemap entries. Derived from the
 * data rather than a hardcoded list: a neighborhood earns a page by having
 * events in it, and loses the page when it runs dry. That's deliberate — a
 * printed QR code pointing at an empty page is worse than a 404, because the
 * person scanning it has already walked over to read the flyer.
 *
 * 'Unknown' is excluded. It's the fallback for a venue with no neighborhood
 * set, not a place anyone can go.
 */
export async function getNeighborhoods(): Promise<NeighborhoodSummary[]> {
    const [eventsRes, recurringRes] = await Promise.all([
        supabase
            .from('events')
            .select('venues(neighborhood)')
            .eq('status', 'approved')
            .gte('event_date', todayInLA()),
        supabase
            .from('recurring_events')
            .select('venues(neighborhood)')
            .eq('status', 'approved'),
    ]);

    if (eventsRes.error) console.error('Error fetching event neighborhoods:', eventsRes.error);
    if (recurringRes.error) console.error('Error fetching recurring neighborhoods:', recurringRes.error);

    const tally = new Map<string, NeighborhoodSummary>();
    const bump = (raw: any, key: 'events' | 'recurring') => {
        const name = raw?.venues?.neighborhood;
        if (!name || name === 'Unknown') return;
        const row = tally.get(name) ?? { name, events: 0, recurring: 0 };
        row[key] += 1;
        tally.set(name, row);
    };

    for (const row of eventsRes.data || []) bump(row, 'events');
    for (const row of recurringRes.data || []) bump(row, 'recurring');

    return [...tally.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function getGuides(): Promise<GuideWithItems[]> {
    const { data, error } = await supabase
        .from('guides')
        .select(`
            *,
            items:guide_items(
                *,
                venues(*)
            )
        `)
        .in('slug', PUBLISHED_GUIDE_SLUGS);

    if (error) {
        console.error('Error fetching guides:', error);
        return [];
    }
    return data || [];
}

export async function getRecurringEvents(): Promise<RecurringEvent[]> {
    const { data, error } = await supabase
        .from('recurring_events')
        .select(`
            id, event_name, category, day_of_week, start_time, end_time,
            recurrence, description, metadata,
            venues (name, neighborhood, lat, lng, url, image_url, instagram_handle)
        `)
        .eq('status', 'approved')
        .order('day_of_week', { ascending: true })
        .order('start_time', { ascending: true });

    if (error) {
        console.error('Error fetching recurring events:', error);
        return [];
    }

    return (data || []).map(toRecurringEvent);
}

export async function getAdminRecurringEvents(): Promise<(RecurringEvent & { status: string })[]> {
    const { data, error } = await supabase
        .from('recurring_events')
        .select(`
            id, event_name, category, day_of_week, start_time, end_time,
            recurrence, description, status, metadata,
            venues (name, neighborhood, lat, lng, url, image_url, instagram_handle)
        `)
        .order('day_of_week', { ascending: true })
        .order('start_time', { ascending: true });

    if (error) {
        console.error('Error fetching admin recurring events:', error);
        return [];
    }

    return (data || []).map((e: any) => ({
        id: e.id,
        event_name: e.event_name,
        category: e.category,
        day_of_week: e.day_of_week,
        start_time: e.start_time,
        end_time: e.end_time,
        recurrence: e.recurrence,
        description: e.description,
        status: e.status || 'pending',
        venue_name: e.venues?.name || 'Unknown',
        neighborhood: e.venues?.neighborhood || 'Unknown',
        // The venue's public handle. Collected on the submit form and in
        // /admin, but it had never been sent to the client, so nothing
        // could show it.
        venueInstagram: e.venues?.instagram_handle || null,
        // Never invent coordinates: an un-geocoded venue is skipped on the
        // map, not dropped onto a downtown default.
        lat: e.venues?.lat ?? null,
        lng: e.venues?.lng ?? null,
        venue_url: e.venues?.url,
        // A per-night image beats a generic venue photo: a mahjong table says
        // what Mahjong Monday is, where one bar shot has to stand in for every
        // night the room runs. Falls back to the venue photo, then to the
        // branded card.
        venue_image: e.metadata?.image_url || e.venues?.image_url,
    }));
}

/** The venue fields a venue page shows. */
export type VenueDetail = {
    name: string;
    neighborhood: string | null;
    address: string | null;
    url: string | null;
    image: string | null;
    instagram: string | null;
    lat: number | null;
    lng: number | null;
};

export type VenuePageData = {
    /** The canonical slug, so /venue/Village-Well can canonicalise. */
    slug: string;
    venue: VenueDetail;
    /** Approved one-off events from today on, soonest first. */
    upcoming: Event[];
    /** Approved standing nights, Sunday first. */
    recurring: RecurringEvent[];
};

const EVENT_SELECT = `
      id,
      event_name,
      event_date,
      start_time,
      end_time,
      event_vibe,
      flyer_url,
      source_url,
      curation_level,
      metadata,
      venues (
        name,
        neighborhood,
        address,
        lat,
        lng,
        url,
        image_url,
        instagram_handle
      )
    `;

/**
 * Everything a venue's page shows: the venue, its standing nights and its
 * upcoming one-offs.
 *
 * The venue lookup is by slug over the whole (small, ~70 row) table, because
 * the slug isn't stored. If two rows share a slug, they're treated as one
 * venue — in this data that means the same room entered twice (by the scout
 * and by hand), and showing its nights on one page is the right answer.
 *
 * Returns null when no venue matches, or when the venue has nothing to show.
 * That matches the neighborhood pages: a venue earns a page by having
 * something on, and an empty page that looks like the room has closed is
 * worse than an honest 404.
 */
export async function getVenuePage(slug: string): Promise<VenuePageData | null> {
    const target = venueSlug(slug);
    if (!target) return null;

    const { data: venues, error } = await supabase
        .from('venues')
        .select('id, name, neighborhood, address, lat, lng, url, image_url, instagram_handle');

    if (error) {
        console.error('Error fetching venues for venue page:', error);
        return null;
    }

    const matches = ((venues || []) as any[]).filter(v => venueSlug(v.name) === target);
    if (!matches.length) return null;

    const [eventsRes, recurringRes] = await Promise.all([
        supabase
            .from('events')
            .select(EVENT_SELECT)
            .in('venue_id', matches.map(v => v.id))
            .eq('status', 'approved')
            .gte('event_date', todayInLA())
            .order('event_date', { ascending: true })
            .order('start_time', { ascending: true }),
        supabase
            .from('recurring_events')
            .select(`
            id, event_name, category, day_of_week, start_time, end_time,
            recurrence, description, metadata,
            venues (name, neighborhood, lat, lng, url, image_url, instagram_handle)
        `)
            .in('venue_id', matches.map(v => v.id))
            .eq('status', 'approved')
            .order('day_of_week', { ascending: true })
            .order('start_time', { ascending: true }),
    ]);

    if (eventsRes.error) console.error('Error fetching venue events:', eventsRes.error);
    if (recurringRes.error) console.error('Error fetching venue recurring events:', recurringRes.error);

    const upcoming = (eventsRes.data || []).map(toEvent);
    const recurring = (recurringRes.data || []).map(toRecurringEvent);
    if (!upcoming.length && !recurring.length) return null;

    // First non-empty value across duplicate rows, so a hand-entered row with
    // an address and a scouted row with a photo combine rather than compete.
    const pick = <K extends string>(key: K) =>
        matches.map(v => v[key]).find(x => x !== null && x !== undefined && x !== '') ?? null;

    return {
        slug: target,
        venue: {
            name: matches[0].name,
            neighborhood: pick('neighborhood'),
            address: pick('address'),
            url: pick('url'),
            image: pick('image_url'),
            instagram: pick('instagram_handle'),
            lat: pick('lat'),
            lng: pick('lng'),
        },
        upcoming,
        recurring,
    };
}

export type VenueSummary = {
    slug: string;
    name: string;
    events: number;
    recurring: number;
};

/**
 * Venues that currently have a page, with counts. Backs the sitemap entries —
 * the same "earns a page by having something on" rule as getVenuePage.
 */
export async function getVenueSummaries(): Promise<VenueSummary[]> {
    const [eventsRes, recurringRes] = await Promise.all([
        supabase
            .from('events')
            .select('venues(name)')
            .eq('status', 'approved')
            .gte('event_date', todayInLA()),
        supabase
            .from('recurring_events')
            .select('venues(name)')
            .eq('status', 'approved'),
    ]);

    if (eventsRes.error) console.error('Error fetching venue event counts:', eventsRes.error);
    if (recurringRes.error) console.error('Error fetching venue recurring counts:', recurringRes.error);

    const tally = new Map<string, VenueSummary>();
    const bump = (raw: any, key: 'events' | 'recurring') => {
        const name = raw?.venues?.name;
        const slug = venueSlug(name);
        if (!name || !slug || slug === 'unknown') return;
        const row = tally.get(slug) ?? { slug, name, events: 0, recurring: 0 };
        row[key] += 1;
        tally.set(slug, row);
    };

    for (const row of eventsRes.data || []) bump(row, 'events');
    for (const row of recurringRes.data || []) bump(row, 'recurring');

    return [...tally.values()].sort((a, b) => a.name.localeCompare(b.name));
}
