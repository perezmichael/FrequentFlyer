import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getEventById } from '@/lib/queries';
import { formatEventDateTime } from '@/features/frequent-flyer/data/events';
import { absoluteUrl } from '@/lib/site';
import { eventJsonLd } from '@/lib/schema';
import OutboundLink from '@/features/frequent-flyer/components/OutboundLink';
import { hasRealImage } from '@/features/frequent-flyer/data/vibePlaceholders';
import SmartImage from '@/components/SmartImage';
import GeneratedFlyer from '@/features/frequent-flyer/components/GeneratedFlyer';
import ShareButton from '@/features/frequent-flyer/components/ShareButton';
import MapPinLink from '@/features/frequent-flyer/components/MapPinLink';
import { mapsUrl } from '@/lib/maps';
import VenueLocation from '@/features/frequent-flyer/components/VenueLocation';
import styles from './page.module.css';

// Fetch live so a freshly-approved event is shareable immediately.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
    const event = await getEventById(params.id);
    if (!event) return { title: 'Event not found' };

    const when = formatEventDateTime(event.date, event.startTime, event.endTime);
    const description = `${event.location} · ${when}`;
    // The flyer becomes the link-preview image when texted/posted — the whole
    // point of a shareable page. Fall back to no image for flyerless events.
    const images = hasRealImage(event.image) ? [event.image] : [];

    return {
        // No " · Frequent Flyer" suffix here — the root layout's title
        // template appends it, and doing both produced "Chess · Frequent
        // Flyer · Frequent Flyer".
        title: event.title,
        description,
        // Without this the page inherits the root canonical and declares
        // itself a duplicate of the homepage, de-indexing every listing.
        alternates: { canonical: `/event/${params.id}` },
        openGraph: {
            url: `/event/${params.id}`,
            title: event.title,
            description,
            images,
            type: 'website',
        },
        twitter: {
            card: 'summary_large_image',
            title: event.title,
            description,
            images,
        },
    };
}

/** Today's date (YYYY-MM-DD) in LA — event dates are LA-local. */
function todayInLA(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
}

export default async function EventPage({ params }: { params: { id: string } }) {
    const event = await getEventById(params.id);
    if (!event) notFound();

    const mapsHref = mapsUrl({
        name: event.venueName,
        address: event.venueAddress,
        neighborhood: event.neighborhood,
        lat: event.lat,
        lng: event.lng,
    });
    const showImage = hasRealImage(event.image);
    const when = formatEventDateTime(event.date, event.startTime, event.endTime);
    const hasDescription = event.description && event.description !== 'No description available';

    /**
     * schema.org Event, which is what makes a listing eligible for Google's
     * event rich results. Every field is omitted rather than guessed when we
     * don't hold it — a wrong startTime or a fabricated price in structured
     * data is worse than none, both for the reader and for the venue.
     */
    /* Built by src/lib/schema.ts so the homepage list and this page can't
       describe the same event differently. It also carries the lineup, the
       price and a timezone-correct start time — all of which were already in
       the database and none of which used to reach the markup. */
    const jsonLd = eventJsonLd(event, {
        performers: event.performers,
        streetAddress: event.venueAddress,
        hasImage: showImage,
    });

    return (
        <main className="min-h-screen bg-cream pt-[100px]">
            <script
                type="application/ld+json"
                // Next injects this verbatim; the payload is our own DB content,
                // serialised with JSON.stringify.
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <div className="max-w-[560px] mx-auto pb-20">
                {/* Hero flyer — full-bleed & tall on mobile, framed card on larger screens */}
                <div className="relative w-full aspect-[4/5] sm:aspect-[4/3] sm:mt-6 sm:rounded-2xl overflow-hidden bg-ink sm:border sm:border-black/40">
                    {showImage ? (
                        /* The one image on the page and above the fold, so it
                           loads eagerly. Quality raised for the same reason as
                           the detail sheet: this is the flyer at reading size. */
                        <SmartImage
                            src={event.image}
                            alt={event.title}
                            sizes="(max-width: 600px) 100vw, 560px"
                            quality={90}
                            priority
                        />
                    ) : (
                        <GeneratedFlyer title={event.title} vibe={event.vibe?.[0]} neighborhood={event.neighborhood} />
                    )}
                </div>

                <div className="px-5 pt-5">
                    {/* A shared link to a pick should say so — that's the whole
                        reason the link is worth sending. */}
                    {(event.vibe?.length || event.curationLevel === 'ff_curated') && (
                        <div className="flex flex-wrap gap-1.5 mb-3">
                            {event.curationLevel === 'ff_curated' && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-brand text-brand font-space-mono text-[11px] font-bold uppercase tracking-[-0.44px] whitespace-nowrap">
                                    ★ FF Pick
                                </span>
                            )}
                            {event.vibe?.map((v) => (
                                <span key={v} className="stamp text-[11px]">{v}</span>
                            ))}
                        </div>
                    )}

                    <h1 className="font-space-grotesk text-[28px] leading-[1.05] font-bold text-ink tracking-[-0.5px] mb-4">
                        {event.title}
                    </h1>

                    <div className="space-y-2 font-space-mono text-[13px] text-black/75 tracking-[-0.2px]">
                        <div className="flex items-start gap-2">
                            {/* Storefront: this row is the venue itself.
                                The pin lives on the address row below, where
                                it means "map". */}
                            <svg className="flex-shrink-0 mt-[1px] text-black/50" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M3 9l1.5-5h15L21 9" />
                                <path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V9z" />
                                <path d="M5 13v8h14v-8" />
                                <path d="M10 21v-5h4v5" />
                            </svg>
                            <span>
                                {/* Linked only while the event is upcoming:
                                    a venue page exists while the room has
                                    something on, and an old shared link to a
                                    past show shouldn't lead to a 404. */}
                                <VenueLocation
                                    location={event.venueName || event.location}
                                    venueName={event.venueName}
                                    linked={event.date >= todayInLA()}
                                />
                                {/* Rides along in the venue row, same as the
                                    detail sheet. Plain anchor, not
                                    OutboundLink — see the note there. */}
                                {event.venueInstagram && (
                                    <>
                                        {' '}
                                        <a
                                            className="group ml-1 whitespace-nowrap hover:text-brand active:text-brand transition-colors"
                                            href={`https://instagram.com/${event.venueInstagram.replace(/^@/, '')}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <svg
                                                className="inline mr-[3px] text-black/50"
                                                style={{ verticalAlign: -2 }}
                                                width="13"
                                                height="13"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                                                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                                                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                                            </svg>
                                            <span className="underline decoration-black/25 underline-offset-2 group-hover:decoration-current group-active:decoration-current">{event.venueInstagram}</span>
                                        </a>
                                    </>
                                )}
                            </span>
                        </div>
                        {/* Venue row, then an address row, like a maps
                            listing: the name goes to the venue page, the pin
                            and the address go to the map. The address is the
                            real target; the pin alone was too small to read
                            as tappable. With no address on file the row says
                            "Open in maps" and the link searches by name. */}
                        {mapsHref && (
                            <div className="flex items-start gap-2">
                                <MapPinLink
                                    href={mapsHref}
                                    venueName={event.venueName}
                                    className="flex-shrink-0 mt-[1px] text-black/50"
                                    linkClassName="hover:text-brand active:text-brand transition-colors"
                                />
                                <a
                                    className="underline decoration-black/25 underline-offset-2 hover:text-brand hover:decoration-current active:text-brand transition-colors"
                                    href={mapsHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    {event.venueAddress
                                    || (event.neighborhood && event.neighborhood !== 'Unknown' ? event.neighborhood : 'Open in maps')}
                                </a>
                            </div>
                        )}
                        <div className="flex items-start gap-2">
                            <svg className="flex-shrink-0 mt-[1px] text-black/50" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                <line x1="16" y1="2" x2="16" y2="6" />
                                <line x1="8" y1="2" x2="8" y2="6" />
                                <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            <span>{when}</span>
                        </div>
                        {event.price && (
                            <div className="flex items-start gap-2">
                                <svg className="flex-shrink-0 mt-[1px] text-black/50" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="12" y1="1" x2="12" y2="23" />
                                    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                                </svg>
                                <span>{event.price}</span>
                            </div>
                        )}
                    </div>

                    {hasDescription && (
                        <p className="mt-4 pt-4 border-t border-black/10 text-[14px] leading-relaxed text-black/80">
                            {event.description}
                        </p>
                    )}

                    {/* Actions */}
                    <div className="mt-6 flex flex-col gap-3">
                        {event.url && (
                            <OutboundLink
                                href={event.url}
                                eventId={event.id}
                                surface="event_page"
                                className={styles.ticketButton}
                            >
                                Event page &amp; tickets
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                    <polyline points="15 3 21 3 21 9" />
                                    <line x1="10" y1="14" x2="21" y2="3" />
                                </svg>
                            </OutboundLink>
                        )}

                        <ShareButton
                            path={`/event/${event.id}`}
                            title={event.title}
                            text={`${event.title} — ${event.location}`}
                            label="Share this event"
                            className={styles.shareButton}
                        />

                        <Link
                            href="/"
                            className="flex items-center justify-center gap-1.5 w-full py-2 font-space-mono uppercase text-[12px] tracking-[-0.44px] text-black/55 hover:text-brand transition-colors"
                        >
                            See what else is on
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="9 18 15 12 9 6" />
                            </svg>
                        </Link>
                    </div>
                </div>
            </div>
        </main>
    );
}
