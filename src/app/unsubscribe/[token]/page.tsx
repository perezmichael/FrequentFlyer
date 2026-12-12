import type { Metadata } from 'next';
import { revalidatePath } from 'next/cache';
import { supabase } from '@/lib/supabase';
import { createPill } from '@/features/frequent-flyer/design/patterns';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
    title: 'Unsubscribe',
    robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The link every newsletter email carries: /unsubscribe/<token>.
 *
 * Unsubscribing takes a button press rather than happening on page load. Mail
 * providers and corporate link scanners open every URL in a message to check
 * it, and a GET that unsubscribes would quietly drop readers who never asked.
 */
export default async function UnsubscribePage({ params }: { params: { token: string } }) {
    const token = UUID_RE.test(params.token) ? params.token : null;

    const { data: row } = token
        ? await supabase
            .from('newsletter_signups')
            .select('email, unsubscribed_at')
            .eq('unsubscribe_token', token)
            .maybeSingle()
        : { data: null };

    async function unsubscribe() {
        'use server';
        if (!token) return;
        await supabase
            .from('newsletter_signups')
            .update({ unsubscribed_at: new Date().toISOString() })
            .eq('unsubscribe_token', token)
            .is('unsubscribed_at', null);
        revalidatePath(`/unsubscribe/${token}`);
    }

    return (
        <div className="min-h-screen bg-cream pt-[140px] px-6">
            <div className="max-w-[520px] mx-auto">
                <p className="font-space-mono uppercase text-[12px] tracking-[-0.44px] text-black/50 mb-4">
                    newsletter
                </p>
                {!row ? (
                    <>
                        <h1 className="font-space-grotesk text-[32px] font-bold text-ink leading-tight mb-4">
                            That link doesn&apos;t match anyone on the list.
                        </h1>
                        <p className="font-space-grotesk text-[16px] text-black/70">
                            If you&apos;re still getting emails, write to{' '}
                            <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand underline">{CONTACT_EMAIL}</a>{' '}
                            and we&apos;ll take you off by hand.
                        </p>
                    </>
                ) : row.unsubscribed_at ? (
                    <>
                        <h1 className="font-space-grotesk text-[32px] font-bold text-ink leading-tight mb-4">
                            You&apos;re unsubscribed.
                        </h1>
                        <p className="font-space-grotesk text-[16px] text-black/70">
                            {row.email} won&apos;t get any more emails from us. The site is still here whenever you want it.
                        </p>
                    </>
                ) : (
                    <>
                        <h1 className="font-space-grotesk text-[32px] font-bold text-ink leading-tight mb-4">
                            Unsubscribe {row.email}?
                        </h1>
                        <form action={unsubscribe}>
                            <button type="submit" className={createPill}>Unsubscribe</button>
                        </form>
                    </>
                )}
            </div>
        </div>
    );
}
