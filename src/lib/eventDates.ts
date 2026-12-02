/**
 * How far ahead an event date may be before we treat it as a parse error.
 *
 * Venues announce a few months out, festivals and big tours up to a year. A
 * date beyond 18 months is almost always a misread year: an agent submission
 * of 2099-07-12 went straight into `events` because the only check was "not in
 * the past". The database enforces the same horizon (see
 * db/schema_metadata_object_and_date_horizon.sql); this is the friendly error
 * in front of it.
 */
export const MAX_EVENT_HORIZON_MONTHS = 18;

/** Latest acceptable event date, as YYYY-MM-DD (UTC, matching Postgres current_date). */
export function latestPlausibleEventDate(now: Date = new Date()): string {
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth() + MAX_EVENT_HORIZON_MONTHS;
    // Clamp to the target month's last day, as Postgres interval math does
    // (Aug 31 + 18 months is Feb 29, not Mar 2).
    const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const d = new Date(Date.UTC(y, m, Math.min(now.getUTCDate(), lastDay)));
    return d.toISOString().slice(0, 10);
}

/** True when a YYYY-MM-DD date is no further out than the horizon. */
export function isWithinEventHorizon(date: string, now: Date = new Date()): boolean {
    return date <= latestPlausibleEventDate(now);
}
