#!/usr/bin/env node
/**
 * Render a sample reel from this week's real picks with a placeholder
 * voiceover, to judge the look before the admin workflow exists.
 *
 *   node scripts/reel/sample.mjs [out.mp4]
 *
 * The voice is local text-to-speech (espeak-ng + an mbrola voice), and the
 * word timings are estimated from each line's length. Both stand in for what
 * the real tool does: your own recording, timed by transcription.
 *
 * Needs: ffmpeg/ffprobe and espeak-ng on PATH; SUPABASE_URL (+ key) in env.
 */
import 'dotenv/config';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { renderReel } from './render.mjs';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://szjwuelaiawmqpbdubtp.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_KEY || '';

/** The draft script: one line per event, a hook, and a sign-off. */
const SCRIPT = {
    hook: { show: 'Seven nights, seven things worth leaving the house for in LA this week.', say: 'Seven nights. Seven things worth leaving the house for, in L A, this week.' },
    lines: [
        { match: 'Milkcrate Mondays', show: 'Monday, Milkcrate Mondays at Melody Lounge. Azul and Sloepoke on the decks till two.', say: 'Monday, Milk crate Mondays at Melody Lounge. Azul and Slow poke on the decks till two.' },
        { match: 'Nerd Nite LA', show: 'Tuesday, Nerd Nite at Brewyard in Glendale. Beer and nerdy talks, my kind of night.', say: 'Tuesday, Nerd Night at Brew yard in Glendale. Beer and nerdy talks, my kind of night.' },
        { match: "Carter Vail", show: 'Wednesday, Carter Vail plays a secret show at Gold-Diggers.', say: 'Wednesday, Carter Vail plays a secret show at Gold Diggers.' },
        { match: 'MORE! Wrestling', show: 'Thursday, MORE! Wrestling in South Pasadena. Yes, real wrestling.', say: 'Thursday, More Wrestling, in South Pasadena. Yes, real wrestling.' },
        { match: 'Bat-Haus', show: 'Friday, Bat-Haus takes over Catch One. Wear black.', say: 'Friday, Bat House takes over Catch One. Wear black.' },
        { match: 'Aparna Nancherla', show: 'Saturday afternoon, Aparna Nancherla is trying again at Lyric Hyperion.', say: 'Saturday afternoon, Aparna Nancherla is trying again, at Lyric Hyperion.' },
        { match: 'Weirdo Night', show: 'And Sunday, Weirdo Night with Dynasty Handbag at Zebulon.', say: 'And Sunday, Weirdo Night, with Dynasty Handbag, at Zebulon.' },
    ],
    signoff: { show: 'Save this, and follow for next week.', say: 'Save this, and follow for next week.' },
};

const LEAD = 0.4;   // silence before the first word: frame 0 stays a clean cover
const GAP = 0.22;   // breath between lines
const TAIL = 1.4;   // hold on the sign-off

const sh = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const probe = (file, entries) => sh('ffprobe', ['-v', 'error', '-show_entries', entries, '-of', 'default=nw=1:nk=1', file]).trim();

async function fetchWeek(from, to) {
    const q = new URLSearchParams({
        select: 'id,event_name,event_date,start_time,end_time,flyer_url,event_vibe,venues(name,neighborhood)',
        status: 'eq.approved',
        curation_level: 'eq.ff_curated',
        order: 'event_date',
    });
    const url = `${SUPABASE_URL}/rest/v1/events?${q}&event_date=gte.${from}&event_date=lte.${to}`;
    const res = await fetch(url, { headers: KEY ? { apikey: KEY, Authorization: `Bearer ${KEY}` } : {} });
    if (!res.ok) throw new Error(`supabase ${res.status}: ${await res.text()}`);
    return res.json();
}

function weekOf(now = new Date()) {
    const d = new Date(now);
    const day = d.getDay();
    d.setDate(d.getDate() - ((day + 6) % 7)); // Monday
    const end = new Date(d);
    end.setDate(d.getDate() + 6);
    const iso = x => x.toISOString().slice(0, 10);
    return { from: iso(d), to: iso(end), start: d, end };
}

/** Speak one line to a trimmed 48k mono wav and return its duration. */
function speak(text, file) {
    const raw = file.replace(/\.wav$/, '.raw.wav');
    sh('espeak-ng', ['-v', 'mb-us2', '-s', '172', '-w', raw, text]);
    // Trim leading/trailing silence so line timings start on the first word.
    sh('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-af',
        'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse',
        '-ar', '48000', '-ac', '1', file]);
    return Number(probe(file, 'format=duration'));
}

/**
 * Spread a line's duration over its words by length, with a little extra
 * for words that end in punctuation (the voice pauses there).
 */
function estimateWords(show, start, dur) {
    const words = show.split(/\s+/).filter(Boolean);
    const weight = w => w.replace(/[^\w]/g, '').length + 2 + (/[.,!?]$/.test(w) ? 3 : 0);
    const total = words.reduce((n, w) => n + weight(w), 0);
    let t = start;
    return words.map(w => {
        const d = (weight(w) / total) * dur;
        const out = { text: w, start: +t.toFixed(3), end: +(t + d).toFixed(3) };
        t += d;
        return out;
    });
}

async function main() {
    const out = path.resolve(process.argv[2] || 'reel-sample.mp4');
    const work = await fs.mkdtemp(path.join(os.tmpdir(), 'ff-reel-'));
    await fs.mkdir(path.join(work, 'flyers'));

    const { from, to, start, end } = weekOf();
    const rows = await fetchWeek(from, to);
    console.log(`${rows.length} picks ${from} → ${to}`);

    // Events for the script lines, flyer downloaded so the render doesn't
    // depend on the network mid-frame.
    const events = [];
    const lines = [];
    for (const line of SCRIPT.lines) {
        const r = rows.find(x => x.event_name.includes(line.match));
        if (!r) { console.warn(`skip: no pick matching "${line.match}"`); continue; }
        let flyerUrl = null, flyerW, flyerH;
        if (r.flyer_url) {
            const res = await fetch(r.flyer_url);
            if (res.ok) {
                const f = path.join(work, 'flyers', `${r.id}.jpg`);
                await fs.writeFile(f, Buffer.from(await res.arrayBuffer()));
                const [w, h] = probe(f, 'stream=width,height').split('\n').map(Number);
                flyerUrl = `flyers/${r.id}.jpg`; flyerW = w; flyerH = h;
            }
        }
        events.push({
            id: r.id, title: r.event_name.trim(), date: r.event_date,
            startTime: r.start_time, endTime: r.end_time,
            venue: r.venues?.name || '', neighborhood: r.venues?.neighborhood || '',
            vibe: r.event_vibe, flyerUrl, flyerW, flyerH,
        });
        lines.push({ ...line, eventId: r.id });
    }

    // Voice: each line spoken, trimmed, then laid on a timeline.
    const all = [{ ...SCRIPT.hook, kind: 'intro' }, ...lines.map(l => ({ ...l, kind: 'event' })), { ...SCRIPT.signoff, kind: 'outro' }];
    let t = LEAD;
    const words = [];
    const segments = [];
    const concat = [];
    all.forEach((l, i) => {
        const f = path.join(work, `line${i}.wav`);
        const dur = speak(l.say, f);
        l.start = t;
        l.dur = dur;
        words.push(...estimateWords(l.show, t, dur));
        concat.push({ f, at: t });
        t += dur + GAP;
    });
    const durationSec = +(t - GAP + TAIL).toFixed(3);

    // Cut a beat before each line's first word: the picture leads the voice.
    const LEADCUT = 0.12;
    all.forEach((l, i) => {
        const s = i === 0 ? 0 : l.start - LEADCUT;
        const e = i === all.length - 1 ? durationSec : all[i + 1].start - LEADCUT;
        segments.push({ kind: l.kind, start: +s.toFixed(3), end: +e.toFixed(3), eventId: l.eventId });
    });

    // Mix the lines into one track at their offsets.
    const voice = path.join(work, 'voice.wav');
    const inputs = concat.flatMap(c => ['-i', c.f]);
    const delays = concat.map((c, i) => `[${i}]adelay=${Math.round(c.at * 1000)}:all=1[a${i}]`).join(';');
    const mix = `${delays};${concat.map((_, i) => `[a${i}]`).join('')}amix=inputs=${concat.length}:normalize=0,apad,atrim=0:${durationSec},loudnorm=I=-14:TP=-1.5:LRA=11`;
    sh('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', mix, '-ar', '48000', voice]);

    const mo = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).toUpperCase();
    const props = {
        audioSrc: 'voice.wav',
        musicSrc: null,
        durationSec,
        dateRange: `${mo(start)} – ${mo(end)}`,
        headline: `${events.length} nights out in LA`,
        events,
        segments,
        words,
    };
    await fs.writeFile(path.join(work, 'props.json'), JSON.stringify(props, null, 2));
    console.log(`script ${durationSec}s, ${words.length} words, work dir ${work}`);

    const { seconds } = await renderReel({ props, outPath: out, publicDir: work });
    console.log(`wrote ${out} in ${seconds.toFixed(1)}s`);
}

main().catch(err => { console.error(err); process.exit(1); });
