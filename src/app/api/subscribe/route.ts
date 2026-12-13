import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { clientKey, rateLimit } from '@/lib/rateLimit';
import {
    EMAIL_RE,
    NEWSLETTER_CONSENT,
    NEWSLETTER_SOURCES,
    type NewsletterSource,
} from '@/features/frequent-flyer/data/newsletter';

/**
 * Add an address to the newsletter list.
 *
 * Always answers { ok: true } for a well-formed address, including one that is
 * already on the list. Saying "already subscribed" would let anyone probe
 * whether a given address is a reader.
 */

export const dynamic = 'force-dynamic';

const str = (v: unknown, max: number) =>
    typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;

export async function POST(req: NextRequest) {
    // The shared public-API limiter (60/min/IP) is generous for a form, but the
    // abuse case here is a script, and a script is caught by it all the same.
    if (!rateLimit(`subscribe:${clientKey(req)}`).ok) {
        return NextResponse.json({ ok: false, error: 'rate_limited' }, { status: 429 });
    }

    let body: any;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ ok: false }, { status: 400 });
    }

    // Honeypot: a field no person can see. Bots fill every input. Pretend it
    // worked so they don't learn to skip it.
    if (str(body?.company, 200)) return NextResponse.json({ ok: true });

    const email = str(body?.email, 254)?.toLowerCase() ?? '';
    if (!EMAIL_RE.test(email)) {
        return NextResponse.json({ ok: false, error: 'invalid_email' }, { status: 400 });
    }

    const source: NewsletterSource = NEWSLETTER_SOURCES.includes(body?.source)
        ? body.source
        : 'popup';

    const { error } = await supabase.from('newsletter_signups').upsert(
        {
            email,
            source,
            page: str(body?.page, 300),
            referrer: str(body?.referrer, 200),
            consent_text: NEWSLETTER_CONSENT,
        },
        // Re-subscribing keeps the original row and date rather than erroring.
        { onConflict: 'email', ignoreDuplicates: true },
    );

    if (error) {
        console.error('newsletter_signups insert failed:', error.message);
        return NextResponse.json({ ok: false, error: 'server' }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
}
