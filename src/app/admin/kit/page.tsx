import { supabase } from '@/lib/supabase';
import KitClient, { KitEvent } from './KitClient';
import { isPresetKey, presetWindow } from './presets';

export const dynamic = 'force-dynamic';

/**
 * The upcoming Thursday→Sunday block. If today is already inside one
 * (Thu/Fri/Sat/Sun), use the block we're standing in rather than skipping a
 * week — the kit is most useful mid-weekend, not only on Mondays.
 */
function weekendWindow(now = new Date()) {
    const day = now.getDay(); // 0 Sun … 6 Sat
    // Thu–Sun belong to the block already under way; Mon–Wed look ahead to the
    // next one. Getting this wrong meant opening the kit on a Friday — exactly
    // when you'd be posting — returned *next* weekend.
    const offset =
        day === 0 ? -3 :        // Sunday: back to Thursday
        day >= 4 ? -(day - 4) : // Thu 0, Fri -1, Sat -2
        4 - day;                // Mon–Wed: forward to Thursday
    const start = new Date(now);
    start.setDate(now.getDate() + offset);
    const end = new Date(start);
    end.setDate(start.getDate() + 3);
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    return { from: iso(start), to: iso(end) };
}

/** Today → N days out, for building a kit that isn't this weekend's. */
function rollingWindow(days: number, now = new Date()) {
    const end = new Date(now);
    end.setDate(now.getDate() + days);
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    return { from: iso(now), to: iso(end) };
}

export default async function KitPage({
    searchParams,
}: {
    searchParams?: { days?: string; preset?: string };
}) {
    // ?preset= picks a post type (its own window and filter). Otherwise the
    // default is the weekend block, and ?days=N widens it so a flyer for a
    // show three weeks out is still reachable without editing code.
    const requested = searchParams?.preset;
    const preset = isPresetKey(requested) ? requested : null;
    const days = Number(searchParams?.days);
    const hasDays = !preset && Number.isFinite(days) && days > 0;
    const { from, to } = preset
        ? presetWindow(preset)
        : hasDays
            ? rollingWindow(Math.min(days, 90))
            : weekendWindow();

    const { data, error } = await supabase
        .from('events')
        .select('id, event_name, event_date, start_time, end_time, flyer_url, event_vibe, curation_level, source_url, status, metadata, editor_locked, venues (id, name, neighborhood, url, instagram_handle)')
        .gte('event_date', from)
        .lte('event_date', to)
        .eq('status', 'approved')
        .order('event_date', { ascending: true })
        // Slide order is caption order, so within a day it runs by start time.
        .order('start_time', { ascending: true, nullsFirst: false });

    if (error) console.error('Kit fetch error:', error);

    const events: KitEvent[] = (data || []).map((e: any) => ({
        id: e.id,
        title: (e.event_name || '').trim(),
        date: e.event_date,
        startTime: e.start_time,
        endTime: e.end_time,
        flyerUrl: e.flyer_url || null,
        vibe: e.event_vibe || null,
        venue: e.venues?.name || '',
        venueId: e.venues?.id || null,
        venueHandle: e.venues?.instagram_handle?.trim() || null,
        price: typeof e.metadata?.price === 'string' && e.metadata.price.trim() ? e.metadata.price.trim() : null,
        neighborhood: e.venues?.neighborhood || '',
        isPick: e.curation_level === 'ff_curated',
        // The event's own page beats the venue calendar — it's what you'd
        // open to confirm the flyer and the time are actually right.
        sourceUrl: e.source_url || e.venues?.url || null,
        // The scout already scores every event 1-10 against vibedoc.md. The
        // kit ignored it and selected on "has a flyer", which this weekend
        // picked 46 of 50 events and averaged a *lower* score than the ones
        // it left out.
        vibeScore: typeof e.metadata?.vibe_score === 'number' ? e.metadata.vibe_score : null,
        // Everything here is status 'approved' by the query above, but the
        // sheet is shared with /admin and shows status either way.
        status: e.status || 'approved',
        lockedFields: Array.isArray(e.editor_locked) && e.editor_locked.length
            ? e.editor_locked
            : (Array.isArray(e.metadata?.editor_locked) ? e.metadata.editor_locked : []),
        scrapedValues: e.metadata?.scraped_values || {},
    }));

    return <KitClient events={events} from={from} to={to} activeDays={hasDays ? days : null} preset={preset} />;
}
