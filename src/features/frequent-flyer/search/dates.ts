/**
 * Calendar helpers for the home feed, all in the viewer's LOCAL time.
 *
 * Dates are carried as YYYY-MM-DD strings because that's what `event_date`
 * is, and string comparison on that format is chronological. Never build one
 * with toISOString — that converts to UTC and lands a day early in LA after
 * 4pm, the bug that once put every event under the wrong day pill.
 */

export function isoDate(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseIso(iso: string): Date {
    return new Date(`${iso}T00:00:00`);
}

const LA = 'America/Los_Angeles';

/**
 * Today in Los Angeles, whatever the viewer's or server's clock says.
 *
 * Every event is in LA, and the server already cuts the feed at todayInLA().
 * The page is rendered on a UTC server and hydrated in the browser, and the
 * two used to disagree about "today" from 4pm Pacific (midnight UTC), so the
 * first paint and the hydrated page showed different days.
 */
export function todayIso(now = new Date()): string {
    // en-CA formats as YYYY-MM-DD.
    return new Intl.DateTimeFormat('en-CA', { timeZone: LA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The hour (0–23) in Los Angeles. */
export function laHour(now = new Date()): number {
    const h = new Intl.DateTimeFormat('en-US', { timeZone: LA, hour: 'numeric', hourCycle: 'h23' }).format(now);
    return Number(h) % 24;
}

export function addDays(iso: string, n: number): string {
    const d = parseIso(iso);
    d.setDate(d.getDate() + n);
    return isoDate(d);
}

export function weekdayOf(iso: string): number {
    return parseIso(iso).getDay();
}

export function daysBetween(fromIso: string, toIso: string): number {
    return Math.round((parseIso(toIso).getTime() - parseIso(fromIso).getTime()) / 86_400_000);
}

/** The first date on or after `fromIso` that falls on `weekday` (0=Sun). */
export function nextWeekday(fromIso: string, weekday: number): string {
    return addDays(fromIso, (weekday - weekdayOf(fromIso) + 7) % 7);
}

/** Far enough out to mean "no upper bound" while staying a comparable string. */
export const FAR_FUTURE = '9999-12-31';

export interface DateRange {
    from: string;
    to: string;
}

/**
 * The time controls on the home page.
 *
 * `week` is the default. A rolling seven days rather than "through Sunday"
 * because the Sunday boundary collapses to a single day on Sundays. PostHog
 * (Aug–Dec 2026) put 84% of opened events within two days of the visit and 94%
 * within six, so the week covers nearly everything people act on, and the old
 * 30-day default mostly added a thin, unscouted tail.
 *
 * `later` is what the week leaves out. It isn't hidden: 18% of venue
 * click-throughs were for events one to four weeks away, made by the people
 * closest to buying a ticket.
 *
 * `any` only appears while searching. A search for an artist has to find them
 * even when they play in January.
 */
export type When = 'week' | 'today' | 'tomorrow' | 'weekend' | 'later' | 'any';

export function weekendRange(today: string): DateRange {
    const dow = weekdayOf(today);
    // Already in the weekend: from today through Sunday.
    if (dow === 5 || dow === 6 || dow === 0) {
        return { from: today, to: addDays(today, (7 - dow) % 7) };
    }
    const friday = addDays(today, 5 - dow);
    return { from: friday, to: addDays(friday, 2) };
}

export function whenRange(when: When, today: string): DateRange {
    switch (when) {
        case 'today': return { from: today, to: today };
        case 'tomorrow': { const t = addDays(today, 1); return { from: t, to: t }; }
        case 'weekend': return weekendRange(today);
        case 'week': return { from: today, to: addDays(today, 6) };
        case 'later': return { from: addDays(today, 7), to: FAR_FUTURE };
        case 'any': return { from: today, to: FAR_FUTURE };
    }
}

/**
 * The first date in `range` that a weekly night falls on, or null.
 * Ranges of a week or more always contain one.
 */
export function firstWeekdayIn(range: DateRange, weekday: number): string | null {
    const d = nextWeekday(range.from, weekday);
    return d <= range.to ? d : null;
}

const SHORT_FMT: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };

/** "Wed, Dec 16". */
export function shortDate(iso: string): string {
    return parseIso(iso).toLocaleDateString('en-US', SHORT_FMT);
}

/**
 * The heading for a day in the feed: "Tonight" / "Today", "Tomorrow", or the
 * date. "Tonight" only after 4pm, when "today" would read as already over.
 */
export function dayHeading(iso: string, today: string, now = new Date()): string {
    if (iso === today) return laHour(now) >= 16 ? 'Tonight' : 'Today';
    if (iso === addDays(today, 1)) return 'Tomorrow';
    return shortDate(iso);
}

/** Label for an arbitrary range: "Fri, Dec 18" or "Dec 18 – Dec 20". */
export function rangeLabel(range: DateRange, today: string): string {
    if (range.from === range.to) {
        if (range.from === today) return 'Today';
        if (range.from === addDays(today, 1)) return 'Tomorrow';
        return shortDate(range.from);
    }
    const md = (iso: string) => parseIso(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (range.to === FAR_FUTURE) return `From ${md(range.from)}`;
    return `${md(range.from)} – ${md(range.to)}`;
}
