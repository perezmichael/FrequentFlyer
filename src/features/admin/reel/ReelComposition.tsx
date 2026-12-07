import React, { useMemo } from 'react';
import {
    AbsoluteFill,
    Audio,
    Img,
    Sequence,
    interpolate,
    spring,
    staticFile,
    useCurrentFrame,
    useVideoConfig,
} from 'remotion';
import { REEL_H, SAFE, type ReelEvent, type ReelProps, type ReelSegment, type ReelWord } from './types';

/*
 * The Frequent Flyer reel: one 9:16 template.
 *
 *   cover   cream paper, the week's headline and a fan of the flyers. Frame 0
 *           is a finished composition so it works as the post's cover.
 *   events  one per line of the script: the flyer whole (contain, never
 *           cropped) over a blurred copy of itself, pushing in slowly, with a
 *           cream card for date / title / venue.
 *   outro   the sign-off and the handle.
 *
 * Captions run on top of everything, a few words at a time with the spoken
 * word lit in brick. Everything that matters sits inside SAFE.
 */

const CREAM = '#FFFAEB';
const INK = '#1a1a1a';
const BRICK = '#C2371B';

export const GROTESK = '"Space Grotesk", sans-serif';
export const MONO = '"Space Mono", monospace';

const SAFE_W = SAFE.right - SAFE.left;

/** Frames each incoming event overlaps the one before, for the backdrop fade. */
const OVERLAP = 6;

function src(u: string): string {
    return /^(https?:|data:|blob:)/.test(u) ? u : staticFile(u);
}

/* ---------- copy helpers ------------------------------------------------ */

/** "8 PM", "9:30 PM". */
function clock(t: string | null): string {
    if (!t) return '';
    const m = /^(\d{1,2}):(\d{2})/.exec(t);
    if (!m) return '';
    let h = Number(m[1]);
    const suffix = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return m[2] === '00' ? `${h} ${suffix}` : `${h}:${m[2]} ${suffix}`;
}

/** "TUE DEC 8 · 8 PM" */
export function cardDate(e: ReelEvent): string {
    const d = new Date(`${e.date}T00:00:00`);
    const wd = d.toLocaleDateString('en-US', { weekday: 'short' });
    const mo = d.toLocaleDateString('en-US', { month: 'short' });
    const t = clock(e.startTime);
    return `${wd} ${mo} ${d.getDate()}${t ? ` · ${t}` : ''}`.toUpperCase();
}

/** Title size steps down with length so two lines always hold it. */
function titleSize(title: string): number {
    const n = title.length;
    if (n <= 16) return 74;
    if (n <= 26) return 62;
    if (n <= 40) return 54;
    return 46;
}

/* ---------- captions ---------------------------------------------------- */

interface CaptionPage {
    start: number;
    end: number;
    words: ReelWord[];
}

/**
 * Group words into short pages: at most 3 words / ~16 characters, and a
 * page never runs across a sentence end. Short pages are what make the
 * captions read at a glance.
 */
export function paginate(words: ReelWord[]): CaptionPage[] {
    const pages: CaptionPage[] = [];
    let cur: ReelWord[] = [];
    const flush = () => {
        if (!cur.length) return;
        pages.push({ start: cur[0].start, end: cur[cur.length - 1].end, words: cur });
        cur = [];
    };
    for (const w of words) {
        const chars = cur.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length;
        if (cur.length >= 3 || (cur.length && chars > 16)) flush();
        cur.push(w);
        if (/[.!?,]$/.test(w.text)) flush();
    }
    flush();
    // Hold each page until the next one starts (or briefly past its last
    // word), so captions don't blink off between phrases.
    for (let i = 0; i < pages.length; i++) {
        const next = pages[i + 1];
        pages[i].end = next ? Math.min(next.start, pages[i].end + 0.6) : pages[i].end + 0.6;
    }
    return pages;
}

const Captions: React.FC<{ pages: CaptionPage[]; centerY: number }> = ({ pages, centerY }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();
    const t = frame / fps;
    const page = pages.find(p => t >= p.start && t < p.end);
    if (!page) return null;

    const local = frame - Math.round(page.start * fps);
    const pop = spring({ frame: local, fps, config: { damping: 14, stiffness: 220, mass: 0.6 }, durationInFrames: 8 });
    const scale = interpolate(pop, [0, 1], [0.86, 1]);

    return (
        <div
            style={{
                position: 'absolute',
                left: SAFE.left,
                width: SAFE_W,
                top: centerY,
                transform: `translateY(-50%) scale(${scale})`,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '6px 14px',
                fontFamily: GROTESK,
                fontWeight: 700,
                fontSize: 84,
                lineHeight: 1.05,
                letterSpacing: -2.5,
                textTransform: 'uppercase',
            }}
        >
            {page.words.map((w, i) => {
                const on = t >= w.start && t < (page.words[i + 1]?.start ?? page.end);
                const said = t >= w.start;
                return (
                    <span
                        key={i}
                        style={{
                            padding: '2px 14px 6px',
                            borderRadius: 14,
                            background: on ? BRICK : 'transparent',
                            color: CREAM,
                            opacity: said ? 1 : 0.55,
                            // A hard ink outline + soft shadow keeps cream type
                            // legible over any flyer.
                            WebkitTextStroke: on ? '0px' : `10px ${INK}`,
                            paintOrder: 'stroke fill',
                            textShadow: on ? 'none' : '0 6px 24px rgba(0,0,0,.45)',
                        }}
                    >
                        {w.text.replace(/[,.]$/, '')}
                    </span>
                );
            })}
        </div>
    );
};

/* ---------- pieces ------------------------------------------------------ */

/**
 * The flyer, cover-fit and blurred, as a full-bleed backdrop. Drawn tiny and
 * scaled up: a 40px blur on a 1080x1920 layer is the slowest thing a frame
 * can ask the renderer for, and a small blurred layer looks the same.
 */
const Backdrop: React.FC<{ url: string; drift: number }> = ({ url, drift }) => (
    <AbsoluteFill style={{ overflow: 'hidden', background: INK }}>
        <div
            style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 108,
                height: 192,
                transformOrigin: '0 0',
                transform: `scale(${10 * (1.25 + drift * 0.05)}) translate(${-2 - drift}px, -2px)`,
            }}
        >
            <Img src={src(url)} style={{ width: '120%', height: '120%', objectFit: 'cover', filter: 'blur(5px) saturate(1.15)' }} />
        </div>
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(10,10,10,.55) 0%, rgba(10,10,10,.30) 40%, rgba(10,10,10,.60) 100%)' }} />
    </AbsoluteFill>
);

/** Contained rect of a w x h image in a box. */
function contain(w: number | undefined, h: number | undefined, bw: number, bh: number) {
    const iw = w || 4, ih = h || 5;
    const f = Math.min(bw / iw, bh / ih);
    return { w: iw * f, h: ih * f };
}

const TopBar: React.FC<{ index: number; total: number; dark: boolean }> = ({ index, total, dark }) => {
    const fg = dark ? CREAM : INK;
    return (
        <div style={{ position: 'absolute', left: SAFE.left, width: SAFE_W, top: SAFE.top }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontWeight: 700, fontSize: 26, letterSpacing: -1, textTransform: 'uppercase', color: fg }}>
                <span>Frequent Flyer</span>
                {index > 0 && <span>{String(index).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>}
            </div>
            {index > 0 && (
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    {Array.from({ length: total }, (_, i) => (
                        <div key={i} style={{ flex: 1, height: 5, borderRadius: 5, background: i < index ? fg : dark ? 'rgba(255,250,235,.28)' : 'rgba(26,26,26,.2)' }} />
                    ))}
                </div>
            )}
        </div>
    );
};

/* ---------- segments ---------------------------------------------------- */

const FLYER_TOP = 336;
const FLYER_H = 630;
const CAPTION_Y_EVENT = 1062;
const CARD_TOP = 1180;

const EventScene: React.FC<{ e: ReelEvent; index: number; total: number; durationInFrames: number }> = ({ e, index, total, durationInFrames }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();

    const fadeIn = interpolate(frame, [0, OVERLAP], [0, 1], { extrapolateRight: 'clamp' });
    const enter = spring({ frame, fps, config: { damping: 18, stiffness: 160, mass: 0.7 } });
    const card = spring({ frame: frame - 4, fps, config: { damping: 20, stiffness: 170, mass: 0.7 } });
    // Slow push-in across the whole segment, on top of the entry punch.
    const push = interpolate(frame, [0, durationInFrames], [1, 1.07]);
    const punch = interpolate(enter, [0, 1], [1.14, 1]);
    const rise = interpolate(enter, [0, 1], [90, 0]);
    // Alternate the drift so consecutive flyers don't all slide the same way.
    const dir = index % 2 ? 1 : -1;
    const pan = interpolate(frame, [0, durationInFrames], [0, 14 * dir]);

    const box = contain(e.flyerW, e.flyerH, SAFE_W, FLYER_H);
    const fx = SAFE.left + (SAFE_W - box.w) / 2;
    const fy = FLYER_TOP + (FLYER_H - box.h) / 2;

    return (
        <AbsoluteFill style={{ opacity: fadeIn }}>
            {e.flyerUrl ? <Backdrop url={e.flyerUrl} drift={frame / durationInFrames} /> : <AbsoluteFill style={{ background: INK }} />}
            <TopBar index={index} total={total} dark />

            {e.flyerUrl ? (
                <Img
                    src={src(e.flyerUrl)}
                    style={{
                        position: 'absolute',
                        left: fx,
                        top: fy,
                        width: box.w,
                        height: box.h,
                        borderRadius: 6,
                        boxShadow: '0 30px 80px rgba(0,0,0,.55)',
                        opacity: Math.min(1, enter * 1.6),
                        transform: `translate(${pan}px, ${rise}px) scale(${punch * push})`,
                    }}
                />
            ) : (
                // No flyer: a typographic card, never a stock photo standing in.
                <div style={{ position: 'absolute', left: SAFE.left, top: FLYER_TOP, width: SAFE_W, height: FLYER_H, display: 'flex', alignItems: 'center', fontFamily: GROTESK, fontWeight: 700, fontSize: 96, lineHeight: 0.95, letterSpacing: -4, color: CREAM, textTransform: 'uppercase', transform: `scale(${push})` }}>
                    {e.title}
                </div>
            )}

            <div
                style={{
                    position: 'absolute',
                    left: SAFE.left,
                    width: SAFE_W,
                    // Anchored to the safe zone's bottom edge and grows up,
                    // so a two-line title never gets squeezed or clipped.
                    bottom: REEL_H - SAFE.bottom,
                    minHeight: SAFE.bottom - CARD_TOP,
                    background: CREAM,
                    borderRadius: 28,
                    padding: '24px 32px 26px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 12,
                    boxShadow: '0 20px 60px rgba(0,0,0,.35)',
                    opacity: Math.min(1, card * 1.5),
                    transform: `translateY(${interpolate(card, [0, 1], [70, 0])}px)`,
                }}
            >
                <div style={{ alignSelf: 'flex-start', background: BRICK, color: CREAM, borderRadius: 999, padding: '6px 20px', fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: -1.2 }}>
                    {cardDate(e)}
                </div>
                <div style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: titleSize(e.title), lineHeight: 1.02, paddingBottom: 2, flexShrink: 0, letterSpacing: -2, color: INK, textTransform: 'uppercase', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {e.title}
                </div>
                <div style={{ fontFamily: MONO, fontSize: 27, letterSpacing: -1, color: 'rgba(26,26,26,.72)', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {[e.venue, e.neighborhood].filter(Boolean).join(' · ')}
                </div>
            </div>
        </AbsoluteFill>
    );
};

const FAN_TOP = 790;
const FAN_H = 460;
const CAPTION_Y_COVER = 1340;

/**
 * The cover. Nothing here animates *in*: frame 0 is the thumbnail, so it
 * has to be complete. The fan breathes open while the hook plays.
 */
const IntroScene: React.FC<{ headline: string; dateRange: string; flyers: ReelEvent[] }> = ({ headline, dateRange, flyers }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();
    const open = interpolate(frame, [0, 2.5 * fps], [0, 1], { extrapolateRight: 'clamp', easing: t => 1 - Math.pow(1 - t, 3) });
    const fan = flyers.slice(0, 5);
    const mid = (fan.length - 1) / 2;

    // Lead with a number when there is one, set in brick.
    const m = /^(\d+)\s+(.*)$/.exec(headline);
    return (
        <AbsoluteFill style={{ background: CREAM }}>
            <TopBar index={0} total={0} dark={false} />
            <div style={{ position: 'absolute', left: SAFE.left, width: SAFE_W, top: 312, fontFamily: GROTESK, fontWeight: 700, fontSize: 184, lineHeight: 0.84, letterSpacing: -10, color: INK, textTransform: 'uppercase' }}>
                {m ? (<><span style={{ color: BRICK }}>{m[1]}</span> {m[2]}</>) : headline}
            </div>
            <div style={{ position: 'absolute', left: SAFE.left, top: 676, display: 'flex', gap: 12 }}>
                <span style={{ background: INK, color: CREAM, borderRadius: 999, padding: '10px 24px', fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: -1.2, textTransform: 'uppercase' }}>{dateRange}</span>
                <span style={{ border: `2px solid rgba(26,26,26,.4)`, color: INK, borderRadius: 999, padding: '8px 22px', fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: -1.2, textTransform: 'uppercase' }}>Los Angeles</span>
            </div>
            {fan.map((e, i) => {
                const k = i - mid;
                const box = contain(e.flyerW, e.flyerH, 330, FAN_H);
                const rot = k * (5 + 4 * open);
                const x = SAFE.left + SAFE_W / 2 - box.w / 2 + k * (120 + 40 * open);
                const y = FAN_TOP + (FAN_H - box.h) / 2 + Math.abs(k) * (14 + 10 * open);
                const bob = Math.sin((frame / fps) * 1.6 + i) * 4;
                return e.flyerUrl ? (
                    <Img
                        key={e.id}
                        src={src(e.flyerUrl)}
                        style={{
                            position: 'absolute',
                            left: x,
                            top: y + bob,
                            width: box.w,
                            height: box.h,
                            borderRadius: 6,
                            boxShadow: '0 18px 44px rgba(26,26,26,.35)',
                            transform: `rotate(${rot}deg)`,
                            zIndex: 10 - Math.abs(Math.round(k * 2)),
                        }}
                    />
                ) : null;
            })}
        </AbsoluteFill>
    );
};

const OutroScene: React.FC<{ handle: string }> = ({ handle }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();
    const a = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
    const b = spring({ frame: frame - 5, fps, config: { damping: 18, stiffness: 150 } });
    return (
        <AbsoluteFill style={{ background: INK, opacity: interpolate(frame, [0, OVERLAP], [0, 1], { extrapolateRight: 'clamp' }) }}>
            <TopBar index={0} total={0} dark />
            <div style={{ position: 'absolute', left: SAFE.left, width: SAFE_W, top: 420, fontFamily: GROTESK, fontWeight: 700, fontSize: 140, lineHeight: 0.88, letterSpacing: -7, color: CREAM, textTransform: 'uppercase', transform: `translateY(${interpolate(a, [0, 1], [60, 0])}px)`, opacity: a }}>
                See you <span style={{ color: BRICK }}>out</span> there.
            </div>
            <div style={{ position: 'absolute', left: SAFE.left, top: 860, display: 'flex', flexDirection: 'column', gap: 16, opacity: b, transform: `translateY(${interpolate(b, [0, 1], [40, 0])}px)` }}>
                <span style={{ alignSelf: 'flex-start', background: CREAM, color: INK, borderRadius: 999, padding: '12px 28px', fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: -1.4, textTransform: 'uppercase' }}>@{handle}</span>
                <span style={{ alignSelf: 'flex-start', border: '2px solid rgba(255,250,235,.4)', color: CREAM, borderRadius: 999, padding: '10px 26px', fontFamily: MONO, fontWeight: 700, fontSize: 30, letterSpacing: -1.2, textTransform: 'uppercase' }}>frequentflyerla.com</span>
            </div>
        </AbsoluteFill>
    );
};

/* ---------- the reel ---------------------------------------------------- */

export const ReelComposition: React.FC<ReelProps> = props => {
    const { fps, durationInFrames } = useVideoConfig();
    const frame = useCurrentFrame();
    const pages = useMemo(() => paginate(props.words), [props.words]);
    const byId = useMemo(() => Object.fromEntries(props.events.map(e => [e.id, e])), [props.events]);
    const eventSegs = props.segments.filter(s => s.kind === 'event');

    const toF = (s: number) => Math.round(s * fps);
    const current: ReelSegment | undefined = props.segments.find(s => frame >= toF(s.start) && frame < toF(s.end)) ?? props.segments[props.segments.length - 1];
    const captionY = current?.kind === 'event' ? CAPTION_Y_EVENT : current?.kind === 'outro' ? 1250 : CAPTION_Y_COVER;

    return (
        <AbsoluteFill style={{ background: INK }}>
            {props.segments.map((s, i) => {
                // Each segment after the first starts OVERLAP frames early so
                // it can fade in over the one before; ends where the next one
                // takes over.
                const from = Math.max(0, toF(s.start) - (i ? OVERLAP : 0));
                const until = i === props.segments.length - 1 ? durationInFrames : toF(props.segments[i + 1].start);
                const len = Math.max(1, until - from);
                const e = s.eventId ? byId[s.eventId] : undefined;
                return (
                    <Sequence key={i} from={from} durationInFrames={len} layout="none">
                        <AbsoluteFill>
                            {s.kind === 'intro' && <IntroScene headline={props.headline} dateRange={props.dateRange} flyers={eventSegs.map(x => byId[x.eventId!]).filter(Boolean)} />}
                            {s.kind === 'event' && e && <EventScene e={e} index={eventSegs.indexOf(s) + 1} total={eventSegs.length} durationInFrames={len} />}
                            {s.kind === 'outro' && <OutroScene handle="frequentflyerla" />}
                        </AbsoluteFill>
                    </Sequence>
                );
            })}

            <Captions pages={pages} centerY={captionY} />

            {props.audioSrc && <Audio src={src(props.audioSrc)} />}
            {props.musicSrc && (
                <Audio
                    src={src(props.musicSrc)}
                    loop
                    volume={f => {
                        // Bed under the voice, up a touch on the tail.
                        const base = props.musicVolume ?? 0.12;
                        return f > durationInFrames - fps * 1.5 ? base * 1.6 : base;
                    }}
                />
            )}
        </AbsoluteFill>
    );
};
