'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { X } from 'lucide-react';
import { capture } from '@/lib/analytics';
import { inputPill, solidPill } from '@/features/frequent-flyer/design/patterns';
import { EMAIL_RE, NEWSLETTER_CONSENT } from '@/features/frequent-flyer/data/newsletter';

/**
 * The newsletter ask.
 *
 * Most visitors are on a phone and arrive from an Instagram link, so the rules
 * are about not being the thing that makes them leave:
 *
 *  - Never on arrival. It waits for SHOW_AFTER_MS of time with the tab
 *    visible AND at least one scroll or tap, so it only reaches someone who is
 *    actually browsing (and never a bot or an instant bounce). Google also
 *    penalises mobile interstitials that cover content on entry from search.
 *  - Never over another dialog. If the event detail sheet is open it waits
 *    until that closes.
 *  - On phones it's a bottom sheet, not a full-screen takeover.
 *  - Four ways out: X, "No thanks", Esc, tapping the backdrop. Any of them
 *    silences it for SNOOZE_DAYS. Signing up silences it for good.
 *  - Not on pages where someone is doing a job (create, studio, admin) or
 *    reading something we sent them to deliberately (legal, unsubscribe).
 */

const STORAGE_KEY = 'ff_newsletter';
const SHOW_AFTER_MS = 30_000;
const SNOOZE_DAYS = 30;

const SKIP_ROUTES = [
    '/admin', '/create', '/studio', '/design', '/events2',
    '/unsubscribe', '/privacy', '/terms', '/docs', '/agents',
];

type Stored = { state: 'subscribed' } | { state: 'dismissed'; at: number };

function readStored(): Stored | null {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? (JSON.parse(raw) as Stored) : null;
    } catch {
        return null;
    }
}

function writeStored(v: Stored) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(v));
    } catch {
        /* private mode — it just might ask again next visit */
    }
}

function isSilenced(): boolean {
    const s = readStored();
    if (!s) return false;
    if (s.state === 'subscribed') return true;
    return Date.now() - s.at < SNOOZE_DAYS * 86_400_000;
}

/** utm_source if the link carried one, else the referring site's name. */
function visitReferrer(): string | null {
    try {
        const utm = new URLSearchParams(location.search).get('utm_source');
        if (utm) return utm.toLowerCase();
        const first = sessionStorage.getItem('ff_entry_ref');
        if (first) return first;
        if (!document.referrer) return null;
        const host = new URL(document.referrer).hostname.replace(/^(www|l|lm|m)\./, '');
        return host === location.hostname ? null : host;
    } catch {
        return null;
    }
}

type Status = 'idle' | 'sending' | 'done' | 'error';

export default function NewsletterPrompt() {
    const pathname = usePathname() || '/';
    const [open, setOpen] = useState(false);
    const [email, setEmail] = useState('');
    const [status, setStatus] = useState<Status>('idle');
    const [error, setError] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);
    const returnFocus = useRef<HTMLElement | null>(null);

    const skipped = SKIP_ROUTES.some(r => pathname.startsWith(r));

    // Remember where the visit came from on the first page, before client-side
    // navigation makes document.referrer point at our own site.
    useEffect(() => {
        try {
            if (sessionStorage.getItem('ff_entry_ref') !== null) return;
            sessionStorage.setItem('ff_entry_ref', visitReferrer() ?? '');
        } catch { /* ignore */ }
    }, []);

    // The trigger: visible time + one real interaction. pathname is not a
    // dependency, so moving between pages doesn't restart the clock.
    useEffect(() => {
        if (open || skipped || isSilenced()) return;

        let visibleMs = 0;
        let last = document.visibilityState === 'visible' ? Date.now() : 0;
        let interacted = false;

        const onInteract = () => { interacted = true; };
        const onVisibility = () => {
            if (document.visibilityState === 'visible') last = Date.now();
            else if (last) { visibleMs += Date.now() - last; last = 0; }
        };

        window.addEventListener('scroll', onInteract, { passive: true, capture: true });
        window.addEventListener('pointerdown', onInteract, { passive: true });
        window.addEventListener('keydown', onInteract);
        document.addEventListener('visibilitychange', onVisibility);

        const tick = window.setInterval(() => {
            const total = visibleMs + (last ? Date.now() - last : 0);
            if (total < SHOW_AFTER_MS || !interacted) return;
            // Someone reading an event: wait for them to close it.
            if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
            if (isSilenced()) { window.clearInterval(tick); return; }
            returnFocus.current = document.activeElement as HTMLElement | null;
            setOpen(true);
            capture('newsletter_shown', { page: pathname });
        }, 1000);

        return () => {
            window.clearInterval(tick);
            window.removeEventListener('scroll', onInteract, { capture: true } as EventListenerOptions);
            window.removeEventListener('pointerdown', onInteract);
            window.removeEventListener('keydown', onInteract);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    // pathname is read for the analytics prop only; skipped covers route changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, skipped]);

    const close = useCallback((how: 'x' | 'no_thanks' | 'escape' | 'backdrop' | 'done') => {
        setOpen(false);
        if (how !== 'done') {
            writeStored({ state: 'dismissed', at: Date.now() });
            capture('newsletter_dismissed', { how, page: pathname });
        }
        returnFocus.current?.focus?.();
    }, [pathname]);

    // Esc, focus, and no background scroll while open.
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') close(status === 'done' ? 'done' : 'escape');
        };
        window.addEventListener('keydown', onKey);
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        // Desktop only: on a phone, focusing pops the keyboard over the sheet
        // before the person has decided they want this at all.
        if (window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = prevOverflow;
        };
    }, [open, close, status]);

    async function submit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const value = email.trim();
        if (!EMAIL_RE.test(value)) {
            setError('That doesn’t look like an email address.');
            return;
        }
        setError('');
        setStatus('sending');
        const company = (new FormData(e.currentTarget).get('company') as string) || '';
        try {
            const res = await fetch('/api/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: value,
                    source: 'popup',
                    page: pathname,
                    referrer: visitReferrer(),
                    company,
                }),
            });
            if (!res.ok) throw new Error(String(res.status));
            setStatus('done');
            writeStored({ state: 'subscribed' });
            capture('newsletter_subscribed', { page: pathname });
        } catch {
            setStatus('error');
            setError('Something went wrong on our end. Try again in a minute?');
        }
    }

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-[10050] flex items-end sm:items-center justify-center"
            onMouseDown={e => { if (e.target === e.currentTarget) close(status === 'done' ? 'done' : 'backdrop'); }}
        >
            <div className="absolute inset-0 bg-ink/40 pointer-events-none animate-[ff-fade-in_0.2s_ease-out_both]" aria-hidden />

            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="ff-nl-title"
                aria-describedby="ff-nl-desc"
                className="relative w-full sm:w-[440px] bg-cream text-ink border border-black/40
                           rounded-t-[24px] sm:rounded-[24px] px-6 pt-6 sm:px-7 sm:pt-7
                           pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-7
                           shadow-[0_-8px_30px_rgba(0,0,0,0.12)] sm:shadow-[0_12px_40px_rgba(0,0,0,0.18)]
                           animate-[ff-fade-up_0.35s_cubic-bezier(0.22,1,0.36,1)_both]
                           motion-reduce:animate-[ff-fade-in_0.2s_ease-out_both]"
            >
                <button
                    type="button"
                    onClick={() => close(status === 'done' ? 'done' : 'x')}
                    aria-label="Close"
                    className="absolute top-3 right-3 w-11 h-11 flex items-center justify-center rounded-full
                               text-black/60 hover:text-ink hover:bg-black/5 transition-colors"
                >
                    <X size={20} strokeWidth={1.75} />
                </button>

                {status === 'done' ? (
                    <div className="pr-8">
                        <p className="font-space-mono uppercase text-[12px] tracking-[-0.44px] text-brand mb-3">
                            you&apos;re on the list
                        </p>
                        <h2 id="ff-nl-title" className="font-space-grotesk text-[28px] font-bold leading-[1.05] mb-3">
                            See you out there.
                        </h2>
                        <p id="ff-nl-desc" className="font-space-grotesk text-[15px] text-black/70 mb-5">
                            We&apos;ll only write when there&apos;s something worth leaving the house for.
                        </p>
                        <button type="button" className={solidPill} onClick={() => close('done')}>
                            Back to the site
                        </button>
                    </div>
                ) : (
                    <>
                        <p className="font-space-mono uppercase text-[12px] tracking-[-0.44px] text-brand mb-3 pr-10">
                            the frequent flyer list
                        </p>
                        <h2 id="ff-nl-title" className="font-space-grotesk text-[28px] font-bold leading-[1.05] mb-3 pr-8">
                            Get the best of LA in your inbox.
                        </h2>
                        <p id="ff-nl-desc" className="font-space-grotesk text-[15px] text-black/70 mb-5">
                            The nights worth going to, new spots, and first word on Frequent Flyer events.
                        </p>

                        <form onSubmit={submit} noValidate className="flex flex-col sm:flex-row gap-2">
                            <label htmlFor="ff-nl-email" className="sr-only">Email address</label>
                            <input
                                ref={inputRef}
                                id="ff-nl-email"
                                type="email"
                                inputMode="email"
                                autoComplete="email"
                                enterKeyHint="send"
                                placeholder="you@email.com"
                                value={email}
                                onChange={e => { setEmail(e.target.value); if (error) setError(''); }}
                                aria-invalid={Boolean(error)}
                                aria-describedby={error ? 'ff-nl-error' : undefined}
                                className={inputPill}
                            />
                            {/* Honeypot. Hidden from people and screen readers; bots fill it. */}
                            <input
                                type="text"
                                name="company"
                                tabIndex={-1}
                                autoComplete="off"
                                aria-hidden
                                className="absolute -left-[9999px] w-px h-px opacity-0"
                            />
                            <button type="submit" className={solidPill} disabled={status === 'sending'}>
                                {status === 'sending' ? 'Sending…' : 'Sign up'}
                            </button>
                        </form>

                        {error && (
                            <p id="ff-nl-error" role="alert" className="font-space-mono text-[12px] text-brand mt-2">
                                {error}
                            </p>
                        )}

                        <p className="font-space-grotesk text-[12px] text-black/50 mt-3 leading-snug">
                            {NEWSLETTER_CONSENT}{' '}
                            <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">Privacy</Link>.
                        </p>

                        <button
                            type="button"
                            onClick={() => close('no_thanks')}
                            className="mt-4 font-space-mono uppercase text-[12px] tracking-[-0.44px] text-black/55
                                       hover:text-ink underline underline-offset-4 py-2"
                        >
                            No thanks
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
