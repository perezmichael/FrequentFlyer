import { continueRender, delayRender } from 'remotion';

/**
 * Space Grotesk + Space Mono, loaded from files shipped with the template
 * (latin subset, SIL Open Font License) rather than Google Fonts, so a render
 * never waits on — or fails for — a third-party font host.
 */
export interface ReelFontUrls {
    grotesk: string;
    mono400: string;
    mono700: string;
}

let loaded: Promise<void> | null = null;

export function loadReelFonts(urls: ReelFontUrls): void {
    if (loaded || typeof document === 'undefined') return;
    const handle = delayRender('Loading reel fonts');
    const faces = [
        new FontFace('Space Grotesk', `url(${urls.grotesk}) format('woff2')`, { weight: '300 700' }),
        new FontFace('Space Mono', `url(${urls.mono400}) format('woff2')`, { weight: '400' }),
        new FontFace('Space Mono', `url(${urls.mono700}) format('woff2')`, { weight: '700' }),
    ];
    loaded = Promise.all(faces.map(f => f.load().then(ff => { document.fonts.add(ff); })))
        .then(() => continueRender(handle))
        .catch(err => { console.error('reel fonts failed', err); continueRender(handle); });
}
