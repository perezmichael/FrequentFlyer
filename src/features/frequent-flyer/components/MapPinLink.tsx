import type { ReactNode } from 'react';

/**
 * The location pin. When the venue can be found on a map it opens maps in a
 * new tab; otherwise it's the same icon with nothing to press. `className`
 * goes on the outermost element either way (spacing, colour); `linkClassName`
 * is added only when it's a link (hover state).
 */
export default function MapPinLink({
    href,
    venueName,
    className,
    linkClassName,
}: {
    href: string | null;
    venueName?: string;
    className?: string;
    linkClassName?: string;
}) {
    const icon = (svgClass?: string): ReactNode => (
        <svg
            className={svgClass}
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
        </svg>
    );
    if (!href) return icon(className);
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={venueName ? `Open ${venueName} in maps` : 'Open in maps'}
            title="Open in maps"
            className={[className, linkClassName].filter(Boolean).join(' ')}
            style={{ display: 'block' }}
        >
            {icon('block')}
        </a>
    );
}
