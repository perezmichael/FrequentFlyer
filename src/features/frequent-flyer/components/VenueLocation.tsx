import Link from 'next/link';
import { venuePath } from '@/lib/venues';

/**
 * "Village Well, Culver City" with the venue's name linked to its page.
 *
 * The internal link that tells a reader (and a crawler) the venue has a page of
 * its own. Renders the location string exactly as before and only wraps the
 * part that is the venue's name, so nothing reflows. Falls back to plain text
 * when there's no venue name, or when `linked` is false.
 */
export default function VenueLocation({
    location,
    venueName,
    linked = true,
    className = 'underline decoration-black/25 underline-offset-2 hover:text-brand hover:decoration-current transition-colors',
}: {
    location: string;
    venueName?: string | null;
    linked?: boolean;
    className?: string;
}) {
    const href = linked ? venuePath(venueName) : null;
    if (!href || !venueName || !location.startsWith(venueName)) return <>{location}</>;

    return (
        <>
            <Link href={href} className={className}>
                {venueName}
            </Link>
            {location.slice(venueName.length)}
        </>
    );
}
