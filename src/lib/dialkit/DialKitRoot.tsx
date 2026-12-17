'use client';

import dynamic from 'next/dynamic';

/**
 * Mounts DialKit's panel once for the whole app, in development only. In a
 * production build the NODE_ENV check is a constant, the dynamic import is
 * dropped, and this renders nothing. See ./index.ts.
 */
const DialRoot =
    process.env.NODE_ENV === 'development'
        ? dynamic(() => import('./dev').then((m) => m.DialRoot), { ssr: false })
        : null;

export default function DialKitRoot() {
    if (!DialRoot) return null;
    // Bottom left keeps it clear of the navbar and the sheet's close button.
    return <DialRoot position="bottom-left" defaultOpen={false} />;
}
