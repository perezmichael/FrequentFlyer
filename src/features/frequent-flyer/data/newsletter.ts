/**
 * Shared between the popup (client) and /api/subscribe (server), so the
 * sentence stored as consent is always the sentence the visitor actually saw.
 */
export const NEWSLETTER_CONSENT =
    'Occasional emails from Frequent Flyer about LA events. No spam, never shared, unsubscribe anytime.';

/** Good enough to catch typos; the real check is whether mail arrives. */
export const EMAIL_RE = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/;

export const NEWSLETTER_SOURCES = ['popup'] as const;
export type NewsletterSource = (typeof NEWSLETTER_SOURCES)[number];
