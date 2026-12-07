#!/usr/bin/env node
/**
 * Render a reel to MP4 (H.264 + AAC, 1080x1920, 30fps) from a props JSON.
 *
 *   node scripts/reel/render.mjs <props.json> <out.mp4> [--public <dir>]
 *
 * --public is the folder relative asset paths in the props (flyers, audio)
 * resolve against. Runs locally: Remotion drives a headless Chrome and its own
 * bundled ffmpeg. Set REMOTION_BROWSER to use an existing Chrome binary
 * instead of the one Remotion downloads on first run.
 */
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const entry = path.join(root, 'src/features/admin/reel/remotion/index.tsx');

export async function renderReel({ props, outPath, publicDir, onProgress }) {
    const serveUrl = await bundle({
        entryPoint: entry,
        publicDir: publicDir || path.join(root, 'public'),
        // Resolve the app's "@/..." imports the same way Next does.
        webpackOverride: config => ({
            ...config,
            resolve: {
                ...config.resolve,
                alias: { ...(config.resolve?.alias || {}), '@': path.join(root, 'src') },
            },
        }),
    });

    const browserExecutable = process.env.REMOTION_BROWSER || null;
    const composition = await selectComposition({ serveUrl, id: 'Reel', inputProps: props, browserExecutable });

    const started = Date.now();
    await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        audioCodec: 'aac',
        audioBitrate: '192k',
        crf: 18,
        pixelFormat: 'yuv420p',
        // Tag as BT.709 limited range, what the apps' players expect; the
        // default comes out full-range (yuvj420p), which some re-encoders shift.
        colorSpace: 'bt709',
        x264Preset: 'medium',
        outputLocation: outPath,
        inputProps: props,
        browserExecutable,
        concurrency: process.env.REMOTION_CONCURRENCY ? Number(process.env.REMOTION_CONCURRENCY) : null,
        onProgress: onProgress || (({ progress }) => {
            process.stdout.write(`\rrendering ${(progress * 100).toFixed(0)}%   `);
        }),
    });
    process.stdout.write('\n');
    return { seconds: (Date.now() - started) / 1000 };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
    const [propsPath, outPath] = process.argv.slice(2);
    const pi = process.argv.indexOf('--public');
    if (!propsPath || !outPath) {
        console.error('usage: node scripts/reel/render.mjs <props.json> <out.mp4> [--public <dir>]');
        process.exit(1);
    }
    const props = JSON.parse(await fs.readFile(propsPath, 'utf8'));
    const { seconds } = await renderReel({ props, outPath, publicDir: pi > 0 ? process.argv[pi + 1] : undefined });
    console.log(`wrote ${outPath} in ${seconds.toFixed(1)}s`);
}
