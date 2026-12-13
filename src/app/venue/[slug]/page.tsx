import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getVenuePage, type VenuePageData } from '@/lib/queries';
import { formatEventDateParts, type Event } from '@/features/frequent-flyer/data/events';
import {
    DAY_NAMES,
    DAY_NAMES_SHORT,
    formatRecurringTime,
    type RecurringEvent,
} from '@/features/frequent-flyer/data/recurringEvents';
import { hasRealImage } from '@/features/frequent-flyer/data/vibePlaceholders';
import { neighborhoodSlug } from '@/lib/neighborhoods';
import { withReferral } from '@/lib/outbound';
import { mapsUrl } from '@/lib/maps';
import { venueJsonLd } from '@/lib/schema';
import { SITE_NAME } from '@/lib/site';
import SmartImage from '@/components/SmartImage';
import ShareButton from '@/features/frequent-flyer/components/ShareButton';
import MapPinLink from '@/features/frequent-flyer/components/MapPinLink';
// Same two pill buttons as the event page, so a venue and an event share one
// visual language for "go to their site" and "send this to someone".
import buttons from '../../event/[id]/page.module.css';

/**
 * A venue's own page — /venue/village-well.
 *
 * The page that was missing (ROADMAP P2 #8). The feed answers "what's on this
 * week", which scatters a room's standing nights across seven days of
 * listings. This answers "what's on at this place": the nights it runs every
 * week, then its dated one-offs, so Village Well reads as somewhere you could
 * become a regular rather than as a name that keeps appearing.
 *
 * It's also the durable search page for "<venue> events". Event pages expire
 * the day after they happen; this one persists as long as the room has
 * anything on.
 */

// Live data, same as the event and neighborhood pages.
export const dynamic = 'force-dynamic';

type Params = { params: { slug: string } };

/**
 * Standing nights at one venue, folded by name and time.
 *
 * A nightly happy hour is stored as one row per weekday, which would print
 * five identical rows here. Folding on name + time + recurrence turns that
 * into "Mon, Tue, Wed, Thu, Fri" on one line, the way the venue would say it.
 */
type NightGroup = {
    key: string;
    first: RecurringEvent;
    days: number[];
};

function groupNights(nights: RecurringEvent[]): NightGroup[] {
    const groups = new Map<string, NightGroup>();
    for (const n of nights) {
        const key = [
            n.event_name.toLowerCase().trim(),
            n.start_time || '',
            n.end_time || '',
            recurrenceKind(n.recurrence),
        ].join('|');
        const g = groups.get(key);
        if (g) {
            if (!g.days.includes(n.day_of_week)) g.days.push(n.day_of_week);
        } else {
            groups.set(key, { key, first: n, days: [n.day_of_week] });
        }
    }
    // Week order starting Monday, because that's how a week of nights out
    // reads; Sunday goes last rather than first.
    const mondayFirst = (d: number) => (d + 6) % 7;
    const out = [...groups.values()];
    for (const g of out) g.days.sort((a, b) => mondayFirst(a) - mondayFirst(b));
    return out.sort((a, b) => {
        const byDay = mondayFirst(a.days[0]) - mondayFirst(b.days[0]);
        if (byDay) return byDay;
        return (a.first.start_time || '99').localeCompare(b.first.start_time || '99');
    });
}

/**
 * The recurrence column as stored: "weekly" and "Weekly" both occur, and an
 * empty value means weekly. Lowercased so the two spellings fold together.
 */
function recurrenceKind(recurrence: string | null | undefined): string {
    return (recurrence || 'weekly').trim().toLowerCase() || 'weekly';
}

/**
 * "Every Tuesday", "Mon, Wed, Fri", "One Friday a month".
 *
 * The recurrence column already distinguishes biweekly and monthly nights;
 * printing them all as "Every Friday" would send someone on a week it isn't on.
 */
function scheduleLabel(days: number[], recurrence: string | null | undefined): string {
    recurrence = recurrenceKind(recurrence);
    if (days.length > 1) {
        const list = days.map(d => DAY_NAMES_SHORT[d]).join(', ');
        // A folded group shares one recurrence, so a biweekly or monthly
        // night on two days must still say so rather than read as weekly.
        switch (recurrence) {
            case 'biweekly':
                return `Every other ${list}`;
            case 'monthly_first':
                return `First ${list} of the month`;
            case 'monthly_last':
                return `Last ${list} of the month`;
            case 'monthly':
                return `Monthly: ${list}`;
            default:
                return days.length === 7 ? 'Every night' : list;
        }
    }
    const day = DAY_NAMES[days[0]];
    switch (recurrence) {
        case 'biweekly':
            return `Every other ${day}`;
        case 'monthly_first':
            return `First ${day} of the month`;
        case 'monthly_last':
            return `Last ${day} of the month`;
        case 'monthly':
            // The table doesn't say which week of the month, so say only
            // what it does know rather than guess "first".
            return `One ${day} a month`;
        default:
            return `Every ${day}`;
    }
}

/** "Trivia every Tuesday, Karaoke every Thursday" — the first two nights. */
function nightsTeaser(groups: NightGroup[]): string {
    return groups
        .slice(0, 2)
        .map(g => {
            const when = scheduleLabel(g.days, g.first.recurrence);
            // "Happy Hour on Mon, Tue, Wed" reads; "Happy Hour Mon, Tue, Wed"
            // doesn't. Everything else is a phrase that lowercases cleanly.
            if (/^[A-Z][a-z]{2}(, [A-Z][a-z]{2})+$/.test(when)) return `${g.first.event_name} on ${when}`;
            return `${g.first.event_name} ${when.charAt(0).toLowerCase()}${when.slice(1)}`;
        })
        .join(', ');
}

function describe(data: VenuePageData): string {
    const { venue, upcoming, recurring } = data;
    const where = venue.neighborhood && venue.neighborhood !== 'Unknown'
        ? `${venue.name} in ${venue.neighborhood}, Los Angeles`
        : `${venue.name}, Los Angeles`;
    const groups = groupNights(recurring);

    // Counts and names the page actually holds, never adjectives about the
    // room. A number it just counted is safe; "the best bar in Echo Park" isn't.
    const parts: string[] = [];
    if (groups.length) parts.push(nightsTeaser(groups));
    if (upcoming.length) {
        parts.push(`${upcoming.length} upcoming ${upcoming.length === 1 ? 'event' : 'events'}`);
    }
    return `What's on at ${where}: ${parts.join(', plus ')}. Curated by ${SITE_NAME}.`;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const data = await getVenuePage(params.slug);
    if (!data) return { title: 'Venue not found' };

    const { venue, slug } = data;
    const path = `/venue/${slug}`;
    const hood = venue.neighborhood && venue.neighborhood !== 'Unknown' ? venue.neighborhood : null;
    // "Village Well, Culver City: events & weekly nights" — the venue and the
    // neighborhood are both in the title because that's how people search for
    // a room ("village well culver city events"). The root template appends
    // the site name.
    const title = hood ? `${venue.name}, ${hood}: events & weekly nights` : `${venue.name}: events & weekly nights`;
    const description = describe(data);
    const images = hasRealImage(venue.image) ? [venue.image as string] : [];

    return {
        title,
        description,
        // Always the normalised slug, so /venue/Village-Well and
        // /venue/village-well don't compete as duplicates.
        alternates: { canonical: path },
        openGraph: {
            title: `${venue.name} · ${SITE_NAME}`,
            description,
            url: path,
            images,
            type: 'website',
        },
        twitter: {
            card: images.length ? 'summary_large_image' : 'summary',
            title: `${venue.name} · ${SITE_NAME}`,
            description,
            images,
        },
    };
}

function EventRow({ event }: { event: Event }) {
    const { date, time } = formatEventDateParts(event.date, event.startTime, event.endTime);
    // Only the event's own flyer earns a thumbnail here. A venue photo standing
    // in for one would repeat the same picture down the whole list — this page
    // is all one venue.
    const showThumb = event.imageIsFlyer && hasRealImage(event.image);
    // "Sat, Dec 13" → "Sat" over "Dec 13". An unparseable date comes back
    // raw and gets the whole second line to itself.
    const [first, ...rest] = date.split(', ');
    const weekday = rest.length ? first : '';
    const day = rest.length ? rest.join(', ') : date;

    return (
        <li>
            <Link
                href={`/event/${event.id}`}
                className="group flex items-start gap-4 py-4 border-b border-black/10 no-underline"
            >
                <div className="w-[64px] flex-shrink-0 font-space-mono uppercase tracking-[-0.44px] leading-[1.15]">
                    <div className="text-[11px] text-black/55">{weekday}</div>
                    <div className="text-[15px] font-bold text-ink">{day}</div>
                </div>
                <div className="flex-1 min-w-0">
                    <div className="font-space-grotesk text-[18px] leading-[1.15] font-bold text-ink tracking-[-0.3px] group-hover:text-brand transition-colors">
                        {event.title}
                    </div>
                    <div className="mt-1 font-space-mono text-[12px] text-black/60 tracking-[-0.2px]">
                        {[time, event.price, event.soldOut ? 'Sold out' : null].filter(Boolean).join(' · ')}
                    </div>
                    {event.curationLevel === 'ff_curated' && (
                        <span className="mt-2 inline-flex items-center px-2 py-0.5 rounded-full border border-brand text-brand font-space-mono text-[11px] font-bold uppercase tracking-[-0.44px] whitespace-nowrap">
                            ★ FF Pick
                        </span>
                    )}
                </div>
                {showThumb && (
                    <div className="relative w-[56px] aspect-[4/5] flex-shrink-0 rounded-md overflow-hidden border border-black/20 bg-ink">
                        <SmartImage src={event.image} alt={event.title} sizes="56px" />
                    </div>
                )}
            </Link>
        </li>
    );
}

function NightRow({ group }: { group: NightGroup }) {
    const n = group.first;
    const time = formatRecurringTime(n.start_time, n.end_time);
    return (
        <li className="py-4 border-b border-black/10">
            <div className="font-space-mono text-[12px] uppercase tracking-[-0.44px] text-brand">
                {scheduleLabel(group.days, n.recurrence)}
                {time && <span className="text-black/60"> · {time}</span>}
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-space-grotesk text-[18px] leading-[1.15] font-bold text-ink tracking-[-0.3px]">
                    {n.event_name}
                </span>
                {n.category && n.category.toLowerCase() !== n.event_name.toLowerCase() && (
                    <span className="stamp text-[10px]">{n.category}</span>
                )}
            </div>
            {n.description && (
                <p className="mt-1.5 text-[14px] leading-relaxed text-black/75 line-clamp-2">{n.description}</p>
            )}
        </li>
    );
}

const sectionLabel =
    'font-space-mono text-[13px] uppercase tracking-[-0.64px] text-ink pb-2 border-b border-black/40';

export default async function VenuePage({ params }: Params) {
    const data = await getVenuePage(params.slug);
    // No such venue, or nothing on there: same honest 404 as the neighborhood
    // pages, rather than an empty page that reads as a closed room.
    if (!data) notFound();

    const { venue, slug, upcoming, recurring } = data;
    const path = `/venue/${slug}`;
    const groups = groupNights(recurring);
    const hood = venue.neighborhood && venue.neighborhood !== 'Unknown' ? venue.neighborhood : null;
    const showPhoto = hasRealImage(venue.image);
    const handle = venue.instagram?.replace(/^@/, '') || null;
    const mapsHref = mapsUrl(venue);

    const jsonLd = venueJsonLd(
        {
            name: venue.name,
            path,
            neighborhood: hood,
            address: venue.address,
            lat: venue.lat,
            lng: venue.lng,
            url: venue.url,
            image: showPhoto ? venue.image : null,
            instagram: handle,
        },
        upcoming,
    );

    // "Every week" only when it's true; a monthly or every-other-week night
    // makes the set "regular" instead.
    const allWeekly = groups.every(g => recurrenceKind(g.first.recurrence) === 'weekly');
    const counts = [
        groups.length
            ? `${groups.length} ${allWeekly ? 'weekly' : 'regular'} ${groups.length === 1 ? 'night' : 'nights'}`
            : null,
        upcoming.length ? `${upcoming.length} upcoming ${upcoming.length === 1 ? 'event' : 'events'}` : null,
    ].filter(Boolean).join(' · ');

    return (
        <main className="min-h-screen bg-cream pt-[100px]">
            <script
                type="application/ld+json"
                // Our own DB content, serialised with JSON.stringify.
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
            <div className="max-w-[640px] mx-auto px-5 pb-20">
                {showPhoto && (
                    <div className="relative w-full aspect-[16/9] mt-2 sm:mt-6 rounded-2xl overflow-hidden bg-ink border border-black/40">
                        <SmartImage
                            src={venue.image as string}
                            alt={venue.name}
                            sizes="(max-width: 680px) 92vw, 640px"
                            priority
                        />
                    </div>
                )}

                <div className="pt-6">
                    <div className="font-space-mono text-[12px] uppercase tracking-[-0.44px] text-black/55">
                        Venue
                        {hood && (
                            <>
                                {' · '}
                                <Link href={`/${neighborhoodSlug(hood)}`} className="hover:text-brand transition-colors">
                                    {hood}
                                </Link>
                            </>
                        )}
                    </div>
                    <h1 className="mt-2 font-space-grotesk text-[36px] sm:text-[48px] leading-[1] font-bold text-ink tracking-[-1px]">
                        {venue.name}
                    </h1>
                    {counts && (
                        <p className="mt-3 font-space-mono text-[13px] uppercase tracking-[-0.44px] text-black/60">
                            {counts}
                        </p>
                    )}

                    {(mapsHref || handle) && (
                        <div className="mt-4 space-y-2 font-space-mono text-[13px] text-black/75 tracking-[-0.2px]">
                            {mapsHref && (
                                <div className="flex items-start gap-2">
                                    <MapPinLink
                                        href={mapsHref}
                                        venueName={venue.name}
                                        className="flex-shrink-0 mt-[1px] text-black/50"
                                        linkClassName="hover:text-brand active:text-brand transition-colors"
                                    />
                                    {/* The address opens maps too: it's the bigger target. With
                                        no address on file, the venue's map position stands in. */}
                                    <a
                                        className="underline decoration-black/25 underline-offset-2 hover:decoration-current active:decoration-current hover:text-brand active:text-brand transition-colors"
                                        href={mapsHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        {venue.address || 'Open in maps'}
                                    </a>
                                </div>
                            )}
                            {handle && (
                                <div className="flex items-start gap-2">
                                    <svg className="flex-shrink-0 mt-[1px] text-black/50" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                                        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                                        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                                    </svg>
                                    <a
                                        className="underline decoration-black/25 underline-offset-2 hover:decoration-current active:decoration-current hover:text-brand active:text-brand transition-colors"
                                        href={`https://instagram.com/${handle}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        @{handle}
                                    </a>
                                </div>
                            )}
                        </div>
                    )}

                    {groups.length > 0 && (
                        <section className="mt-10" aria-labelledby="weekly-nights">
                            <h2 id="weekly-nights" className={sectionLabel}>{allWeekly ? 'Every week' : 'Regular nights'}</h2>
                            <ul>
                                {groups.map(g => <NightRow key={g.key} group={g} />)}
                            </ul>
                        </section>
                    )}

                    <section className="mt-10" aria-labelledby="coming-up">
                        <h2 id="coming-up" className={sectionLabel}>Coming up</h2>
                        {upcoming.length > 0 ? (
                            <ul>
                                {upcoming.map(e => <EventRow key={e.id} event={e} />)}
                            </ul>
                        ) : (
                            <p className="py-4 text-[14px] leading-relaxed text-black/65">
                                Nothing dated on the calendar right now. The {allWeekly ? 'weekly' : 'regular'} nights above still run.
                            </p>
                        )}
                    </section>

                    <div className="mt-8 flex flex-col gap-3">
                        {/* A plain anchor with the referral tag rather than
                            OutboundLink: outbound_click means "left for an
                            event's ticket page", and a venue homepage tap
                            mixed into it would change what that number has
                            always meant. The UTM still lets the venue see us
                            in their own analytics. */}
                        {venue.url && (
                            <a
                                href={withReferral(venue.url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={buttons.ticketButton}
                            >
                                Venue website
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                    <polyline points="15 3 21 3 21 9" />
                                    <line x1="10" y1="14" x2="21" y2="3" />
                                </svg>
                            </a>
                        )}

                        <ShareButton
                            path={path}
                            title={venue.name}
                            text={`What's on at ${venue.name}`}
                            label="Share this venue"
                            className={buttons.shareButton}
                        />

                        <Link
                            href={hood ? `/${neighborhoodSlug(hood)}` : '/'}
                            className="flex items-center justify-center gap-1.5 w-full py-2 font-space-mono uppercase text-[12px] tracking-[-0.44px] text-black/55 hover:text-brand transition-colors"
                        >
                            {hood ? `More in ${hood}` : 'See what else is on'}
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
