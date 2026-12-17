'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import OutboundLink from './OutboundLink';
import { Event, formatEventDateTime } from '@/features/frequent-flyer/data/events';
import { hasRealImage } from '@/features/frequent-flyer/data/vibePlaceholders';
import SmartImage from '@/components/SmartImage';
import { capture } from '@/lib/analytics';
import GeneratedFlyer from './GeneratedFlyer';
import ShareButton from './ShareButton';
import MapPinLink from './MapPinLink';
import { mapsUrl } from '@/lib/maps';
import VenueLocation from './VenueLocation';
import { useDialKit, cssTiming, cssSeconds, type DialConfig } from '@/lib/dialkit';
import styles from './EventDetailSheet.module.css';

interface EventDetailSheetProps {
    event: Event | null;
    onClose: () => void;
    /**
     * Where the listing was opened from, merged into `event_opened`: the
     * surface (feed, picks strip, map, search suggestion), its position in
     * the list, how many days out it is, and the time filter and search in
     * effect. Without it, "which cards get opened" can't be separated from
     * "which cards were near the top", and that bias skews every layout
     * decision taken from this event.
     */
    openContext?: Record<string, unknown>;
}

/**
 * Full-detail view for a single event. Bottom sheet on mobile (drag-handle
 * affordance), centered modal on desktop. Shows the full flyer, venue, date/
 * time, vibe, description, and an out-link to the event's own page / tickets
 * (source_url from the scout, falling back to the venue calendar).
 */
/**
 * The sheet's feel, tunable live in `next dev` from the DialKit panel (bottom
 * left). These defaults are the shipped values; production always uses them.
 * The panel's Save writes edits back into this object, and the CSS module keeps
 * the same numbers as fallbacks for its var()s.
 */
const SHEET_DIALS = {
    // Phone: the sheet rises from the bottom edge.
    slideUp: { type: 'easing', duration: 0.35, ease: [0.14, 0.92, 0.24, 1.15] },
    // Desktop: the centered modal scales and fades in.
    popIn: { type: 'easing', duration: 0.35, ease: [0.12, 0.97, 0.28, 1.18] },
    // Phone: closing slides the sheet back down, from wherever a drag left it.
    slideDown: { type: 'easing', duration: 0.2, ease: [0.32, 0.72, 0, 1] },
    // Desktop: closing fades and shrinks the modal slightly.
    popOut: { type: 'easing', duration: 0.12, ease: [0.32, 0.72, 0, 1] },
    // A drag that falls short of dismissing springs back with this.
    springBack: { type: 'easing', duration: 0.4, ease: [0.13, 0.98, 0.13, 1.32] },
    backdrop: {
        opacity: [0.35, 0, 1, 0.01],
        blur: [1, 0, 12, 0.5],
        fadeIn: [0.32, 0, 1, 0.01],
    },
    // Drag further than this (or flick faster) and the sheet dismisses.
    dismiss: {
        distance: [106, 40, 300, 1],
        velocity: [0.85, 0.1, 2, 0.05], // px per ms
    },
    radius: {
        phone: [20, 0, 40, 1],
        desktop: [18, 0, 40, 1],
    },
    replay: { type: 'action', label: 'Replay open' },
} satisfies DialConfig;

export default function EventDetailSheet({ event, onClose, openContext }: EventDetailSheetProps) {
    // Bumped by the panel's "Replay open" so an edited entrance can be watched
    // again without closing and reopening the sheet.
    const [replayKey, setReplayKey] = useState(0);
    const dials = useDialKit('Event sheet', SHEET_DIALS, {
        id: 'event-sheet',
        onAction: (path) => { if (path === 'replay') setReplayKey((k) => k + 1); },
    });
    const dismissDistance = dials.dismiss.distance;
    const dismissVelocity = dials.dismiss.velocity;

    /* Closing plays an exit before the parent unmounts the sheet. Every way
     * out (backdrop, X, Escape, the grabber, a drag) goes through this, so
     * none of them just blink the sheet away. The wait matches the exit
     * duration for the current layout; with reduced motion it closes at once. */
    const [closing, setClosing] = useState(false);
    const exitDuration = useRef(0);
    exitDuration.current = (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
        ? cssSeconds(dials.popOut)
        : cssSeconds(dials.slideDown));
    const requestClose = useCallback(() => {
        if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            onClose();
            return;
        }
        setClosing(true);
    }, [onClose]);
    useEffect(() => {
        if (!closing) return;
        const t = window.setTimeout(onClose, exitDuration.current * 1000);
        return () => window.clearTimeout(t);
    }, [closing, onClose]);
    const mapsHref = event
        ? mapsUrl({
            name: event.venueName,
            address: event.venueAddress,
            neighborhood: event.neighborhood,
            lat: event.lat,
            lng: event.lng,
        })
        : null;
    // Drag-to-dismiss state for the mobile grab handle. The handle used to be
    // decorative, which read as broken — it advertises a gesture, so it has to
    // actually perform one.
    const [dragY, setDragY] = useState(0);
    const [dragging, setDragging] = useState(false);
    const dragStart = useRef<{ y: number; t: number } | null>(null);

    /* The depth signal the page-view counter structurally cannot see.
     *
     * Opening a listing from the feed renders this sheet in place — it is not a
     * navigation, so no page view is recorded. A week showing "61 landed on /,
     * 2 reached an event page" therefore understated engagement by an unknown
     * amount, because every listing opened without leaving the home page
     * counted as nothing at all. This is the first measurement of it. */
    useEffect(() => {
        if (!event) return;
        capture('event_opened', {
            eventId: event.id,
            title: event.title,
            venue: event.location,
            neighborhood: event.neighborhood,
            curationLevel: event.curationLevel,
            hasFlyer: Boolean(event.imageIsFlyer),
            ...openContext,
        });
        // Context travels with the event it was set for; re-firing when only
        // the context object changes would double-count the open.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [event]);

    const onPointerDown = (e: React.PointerEvent) => {
        dragStart.current = { y: e.clientY, t: Date.now() };
        setDragging(true);
    };

    // Track the gesture on the window rather than on the handle itself: the
    // handle is only ~40x26px, so a real drag leaves it almost immediately and
    // the element would stop receiving pointer events — freezing the sheet
    // mid-drag. (Pointer capture is unreliable here, so don't depend on it.)
    useEffect(() => {
        if (!dragging) return;

        const move = (e: PointerEvent) => {
            if (!dragStart.current) return;
            // Downward only — no rubber-banding the sheet above its stop.
            setDragY(Math.max(0, e.clientY - dragStart.current.y));
        };

        const end = (e: PointerEvent) => {
            const start = dragStart.current;
            dragStart.current = null;
            setDragging(false);
            if (!start) { setDragY(0); return; }
            const dy = Math.max(0, e.clientY - start.y);
            const velocity = dy / Math.max(1, Date.now() - start.t);
            // Dismissing leaves the sheet where the finger let go, so the
            // slide-down carries on from there instead of jumping back first.
            if (dy > dismissDistance || velocity > dismissVelocity) requestClose();
            else setDragY(0);
        };

        window.addEventListener('pointermove', move, { passive: true });
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);
        return () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
        };
    }, [dragging, requestClose, dismissDistance, dismissVelocity]);

    // Reset drag offset whenever a different event opens the sheet.
    useEffect(() => {
        setDragY(0);
        setDragging(false);
        setClosing(false);
        dragStart.current = null;
    }, [event]);

    useEffect(() => {
        if (!event) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') requestClose();
        };
        document.addEventListener('keydown', onKey);
        // Lock background scroll while open
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [event, requestClose]);

    if (!event) return null;

    const showImage = hasRealImage(event.image);

    const slideUp = cssTiming(dials.slideUp);
    const popIn = cssTiming(dials.popIn);
    const springBack = cssTiming(dials.springBack);
    const slideDown = cssTiming(dials.slideDown);
    const popOut = cssTiming(dials.popOut);
    const tuning = {
        '--sheet-backdrop': `rgba(26, 26, 26, ${dials.backdrop.opacity})`,
        '--sheet-blur': `${dials.backdrop.blur}px`,
        '--sheet-fade-duration': `${dials.backdrop.fadeIn}s`,
        '--sheet-slide-duration': slideUp.duration,
        '--sheet-slide-ease': slideUp.ease,
        '--sheet-pop-duration': popIn.duration,
        '--sheet-pop-ease': popIn.ease,
        '--sheet-spring-duration': springBack.duration,
        '--sheet-spring-ease': springBack.ease,
        '--sheet-exit-duration': slideDown.duration,
        '--sheet-exit-ease': slideDown.ease,
        '--sheet-exit-duration-desktop': popOut.duration,
        '--sheet-exit-ease-desktop': popOut.ease,
        '--sheet-radius': `${dials.radius.phone}px`,
        '--sheet-radius-desktop': `${dials.radius.desktop}px`,
    } as CSSProperties;

    return (
        <div
            key={replayKey}
            className={`${styles.overlay} ${closing ? styles.closing : ''}`}
            onClick={requestClose}
            style={tuning}
        >
            <div
                className={styles.sheet}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label={event.title}
                style={dragY && !closing ? {
                    transform: `translateY(${dragY}px)`,
                    // No transition while the finger is down, so it tracks 1:1;
                    // springs back on release.
                    transition: dragging ? 'none' : undefined,
                } : undefined}
            >
                <div
                    className={styles.grabber}
                    onPointerDown={onPointerDown}
                    role="button"
                    tabIndex={0}
                    aria-label="Drag down to close"
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') requestClose(); }}
                >
                    <div className={styles.grabberBar} />
                </div>

                <button className={styles.closeButton} onClick={requestClose} aria-label="Close">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                </button>

                <div className={styles.hero}>
                    {showImage ? (
                        /* Quality is raised here on purpose. This is where a
                           flyer stops being a thumbnail and starts being read —
                           lineups, set times, the address — and the default of
                           75 visibly softens small type on dense artwork. */
                        <SmartImage
                            src={event.image}
                            alt={event.title}
                            className={styles.heroImage}
                            sizes="(max-width: 768px) 100vw, 560px"
                            quality={90}
                        />
                    ) : (
                        <GeneratedFlyer title={event.title} vibe={event.vibe?.[0]} neighborhood={event.neighborhood} />
                    )}
                </div>

                <div className={styles.body}>
                    {/* Pick stamp travels with the event: someone opening a
                        curated pick — or landing on a shared link to one —
                        should see that a human vouched for it. */}
                    {(event.vibe?.length || event.curationLevel === 'ff_curated') && (
                        <div className={styles.vibeRow}>
                            {event.curationLevel === 'ff_curated' && (
                                <span className={styles.pick}>★ FF Pick</span>
                            )}
                            {event.vibe?.map((v) => (
                                <span key={v} className="stamp text-[11px]">{v}</span>
                            ))}
                        </div>
                    )}

                    <h2 className={`${styles.title} font-space-grotesk`}>{event.title}</h2>

                    <div className={`${styles.metaRow} font-space-mono`}>
                        {/* Storefront: this row is the venue. The pin is on
                            the address row below, where it means "map". */}
                        <svg className={styles.metaIcon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M3 9l1.5-5h15L21 9" />
                            <path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V9z" />
                            <path d="M5 13v8h14v-8" />
                            <path d="M10 21v-5h4v5" />
                        </svg>
                        <span>
                            <VenueLocation location={event.venueName || event.location} venueName={event.venueName} />
                            {/* The venue's own Instagram rides along in the venue
                                row rather than taking a row of its own — it
                                belongs to the venue, and an extra meta row was
                                enough to push the share button off a 375x812
                                screen.

                                It wraps to a second line on most venues, and
                                that's accepted for now: measured at 375px the
                                row has 309px of space, and "Name, Neighborhood ·
                                @handle" needs 318–349px for all but the
                                shortest venue names. The glyph is 16px of that
                                but removing it doesn't buy a line back.

                                Deliberately a plain anchor rather than
                                OutboundLink: outbound_click currently means
                                "left for the event's ticket page", and mixing a
                                social tap into that number would quietly change
                                what every past reading of it meant. */}
                            {event.venueInstagram && (
                                <>
                                    {' '}
                                    <a
                                        className={`group ${styles.metaHandle}`}
                                        href={`https://instagram.com/${event.venueInstagram.replace(/^@/, '')}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <svg className={styles.metaHandleIcon} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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

                    {/* Address row, like a maps listing: the pin and the
                        street address both open maps. Same layout as the
                        event page. */}
                    {mapsHref && (
                        <div className={`${styles.metaRow} font-space-mono`}>
                            <MapPinLink
                                href={mapsHref}
                                venueName={event.venueName}
                                className={styles.metaIcon}
                                linkClassName={styles.metaIconLink}
                            />
                            <a className={styles.metaAddress} href={mapsHref} target="_blank" rel="noopener noreferrer">
                                {event.venueAddress
                                    || (event.neighborhood && event.neighborhood !== 'Unknown' ? event.neighborhood : 'Open in maps')}
                            </a>
                        </div>
                    )}

                    <div className={`${styles.metaRow} font-space-mono`}>
                        <svg className={styles.metaIcon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                            <line x1="16" y1="2" x2="16" y2="6" />
                            <line x1="8" y1="2" x2="8" y2="6" />
                            <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                        <span>{formatEventDateTime(event.date, event.startTime, event.endTime)}</span>
                    </div>

                    {event.price && (
                        <div className={`${styles.metaRow} font-space-mono`}>
                            <svg className={styles.metaIcon} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="1" x2="12" y2="23" />
                                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                            </svg>
                            <span>{event.price}</span>
                        </div>
                    )}

                    {event.description && event.description !== 'No description available' && (
                        <p className={styles.description}>{event.description}</p>
                    )}

                    {event.url && (
                        <OutboundLink
                            href={event.url}
                            eventId={event.id}
                            surface="detail_sheet"
                            className={styles.linkButton}
                        >
                            Event page &amp; tickets
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                <polyline points="15 3 21 3 21 9" />
                                <line x1="10" y1="14" x2="21" y2="3" />
                            </svg>
                        </OutboundLink>
                    )}

                    {/* Share — only one-off events have a shareable /event/[id] page */}
                    {!event.id.startsWith('recurring-') && (
                        <ShareButton
                            path={`/event/${event.id}`}
                            title={event.title}
                            text={`${event.title} — ${event.location}`}
                            label="Share this event"
                            className={styles.shareButton}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
