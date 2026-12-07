/**
 * Remotion entry point: the bundle the Node renderer loads. Not imported by
 * Next — the /admin preview uses <Player> with ReelComposition directly.
 */
import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { ReelComposition } from '../ReelComposition';
import { loadReelFonts } from '../fonts';
import grotesk from '../fonts/SpaceGrotesk-latin-var.woff2';
import mono400 from '../fonts/SpaceMono-400-latin.woff2';
import mono700 from '../fonts/SpaceMono-700-latin.woff2';
import { REEL_FPS, REEL_H, REEL_W, type ReelProps } from '../types';

loadReelFonts({ grotesk, mono400, mono700 });

const empty: ReelProps = {
    audioSrc: null,
    durationSec: 10,
    dateRange: '',
    headline: '',
    events: [],
    segments: [],
    words: [],
};

const Root: React.FC = () => (
    <Composition
        id="Reel"
        component={ReelComposition as unknown as React.FC<Record<string, unknown>>}
        width={REEL_W}
        height={REEL_H}
        fps={REEL_FPS}
        durationInFrames={REEL_FPS * 10}
        defaultProps={empty as unknown as Record<string, unknown>}
        calculateMetadata={({ props }) => ({
            durationInFrames: Math.max(1, Math.ceil(((props as unknown as ReelProps).durationSec || 10) * REEL_FPS)),
        })}
    />
);

registerRoot(Root);
