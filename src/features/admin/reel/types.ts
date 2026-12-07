/**
 * The data a reel is rendered from. Everything is plain JSON so the same
 * props drive the in-browser <Player> preview and the Node render.
 *
 * Times are in seconds against the voiceover; the composition converts to
 * frames. Keeping seconds here means a re-timed transcript never has to know
 * the frame rate.
 */

export const REEL_W = 1080;
export const REEL_H = 1920;
export const REEL_FPS = 30;

export interface ReelEvent {
    id: string;
    title: string;
    /** yyyy-mm-dd */
    date: string;
    startTime: string | null;
    endTime: string | null;
    venue: string;
    neighborhood: string;
    vibe: string | null;
    /** http(s) URL, or a path inside the render's public dir. */
    flyerUrl: string | null;
    /** Natural pixel size of the flyer, so its shadow hugs the art, not the box. */
    flyerW?: number;
    flyerH?: number;
}

/** One spoken word, as transcribed (or estimated) from the voiceover. */
export interface ReelWord {
    text: string;
    start: number;
    end: number;
}

/** What is on screen between two times: the cover, one event, or the sign-off. */
export interface ReelSegment {
    kind: 'intro' | 'event' | 'outro';
    start: number;
    end: number;
    eventId?: string;
}

export interface ReelProps {
    /** Voiceover. Null renders silent (useful while laying out). */
    audioSrc: string | null;
    /** Optional royalty-free bed, mixed under the voice. */
    musicSrc?: string | null;
    musicVolume?: number;
    durationSec: number;
    /** "DEC 7 – DEC 13" */
    dateRange: string;
    /** The cover's headline, e.g. "7 nights out in LA". */
    headline: string;
    events: ReelEvent[];
    segments: ReelSegment[];
    words: ReelWord[];
}

/**
 * The area every app leaves alone on a 1080x1920 post: clear of IG Reels' and
 * TikTok's right-hand buttons (x > ~930) and their caption/audio block
 * (y > ~1440), and of the Stories/Snapchat top bars (y < ~220).
 */
export const SAFE = { left: 60, right: 920, top: 250, bottom: 1420 } as const;
