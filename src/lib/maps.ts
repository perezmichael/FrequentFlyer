/**
 * A link that opens a venue in the visitor's maps app.
 *
 * Google's universal "search" link works everywhere: it opens the Google Maps
 * app on phones that have it and the website otherwise. Name plus street
 * address finds the venue's own listing; with no address on file the venue's
 * coordinates drop a pin on the right spot. With neither, there's no link —
 * never a guessed location.
 */
export function mapsUrl(place: {
    name?: string | null;
    address?: string | null;
    lat?: number | null;
    lng?: number | null;
}): string | null {
    const address = place.address?.trim();
    const name = place.name?.trim();
    let query: string | null = null;
    if (address) {
        query = name && !address.toLowerCase().startsWith(name.toLowerCase())
            ? `${name}, ${address}`
            : address;
    } else if (typeof place.lat === 'number' && typeof place.lng === 'number') {
        query = `${place.lat},${place.lng}`;
    }
    if (!query) return null;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
