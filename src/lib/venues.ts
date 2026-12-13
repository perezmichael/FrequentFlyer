/**
 * Venue slugs — /venue/village-well, /venue/the-elysian.
 *
 * The venues table has no slug column, so the slug is derived from the name
 * with the same rules neighborhoods use. That keeps the URL readable enough to
 * print and type, and means there's no second field for the scout or /admin to
 * forget to fill in.
 *
 * Matching is by comparing slugs, never by un-slugifying, for the same reason
 * as neighborhoods: "Gold-Diggers" and "Gold Diggers" both land on
 * gold-diggers, and a lookup that guesses at punctuation eventually guesses
 * wrong.
 */
import { neighborhoodSlug } from '@/lib/neighborhoods';

/** "Village Well" → "village-well". */
export function venueSlug(name: string | null | undefined): string {
    return neighborhoodSlug(name || '');
}

/** Site-relative path to a venue's page, or null when the name is unusable. */
export function venuePath(name: string | null | undefined): string | null {
    const slug = venueSlug(name);
    if (!slug || slug === 'unknown') return null;
    return `/venue/${slug}`;
}
