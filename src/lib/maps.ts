/**
 * A link that opens a venue in the visitor's maps app.
 *
 * Google's universal "search" link works everywhere: it opens the Google Maps
 * app on phones that have it and the website otherwise.
 *
 * - Name plus street address finds the venue's own listing.
 * - With no address on file, name plus neighborhood is a place search, which
 *   still lands on the venue's listing (hours, photos, directions) for any
 *   room Google knows. That beats our stored coordinates: those come from a
 *   geocoder and only drop an unlabelled pin, sometimes on the block rather
 *   than the door.
 * - Coordinates are the last resort, for a row with no usable name.
 *
 * With none of those, there's no link — never a guessed location.
 */
export function mapsUrl(place: {
    name?: string | null;
    address?: string | null;
    neighborhood?: string | null;
    lat?: number | null;
    lng?: number | null;
}): string | null {
    const address = place.address?.trim();
    const name = place.name?.trim();
    const hood = place.neighborhood?.trim();
    let query: string | null = null;
    if (address) {
        query = name && !address.toLowerCase().startsWith(name.toLowerCase())
            ? `${name}, ${address}`
            : address;
    } else if (name && name.toLowerCase() !== 'unknown') {
        const area = hood && hood.toLowerCase() !== 'unknown' ? `${hood}, ` : '';
        query = `${name}, ${area}Los Angeles, CA`;
    } else if (typeof place.lat === 'number' && typeof place.lng === 'number') {
        query = `${place.lat},${place.lng}`;
    }
    if (!query) return null;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
