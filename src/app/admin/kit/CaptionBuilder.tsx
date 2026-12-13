'use client';

import { useEffect, useMemo, useState } from 'react';
import { updateVenue } from '@/app/actions';
import { buildCaption, normalizeHandle, Preset, CaptionEvent } from './presets';

export interface CaptionSlide extends CaptionEvent {
    id: string;
    venueId: string | null;
}

const pill = 'rounded-full border px-4 py-2 font-space-mono text-[13px] uppercase tracking-[-0.44px] transition-colors';
const label = 'font-space-mono text-[11px] uppercase tracking-[-0.44px] text-ink/50';

/**
 * The post caption, written from the slides you've selected.
 *
 * Captions used to be typed out by hand each week: day by day, with times,
 * prices and the venue's handle looked up separately. This writes that draft
 * from the same selection the slides come from, so the two can't drift.
 *
 * Venues without a handle on file are listed with an input. Saving one writes
 * it to the venue record, so every future caption picks it up.
 */
export default function CaptionBuilder({ preset, slides }: { preset: Preset | null; slides: CaptionSlide[] }) {
    // Handles saved in this session, layered over what the server sent.
    const [savedHandles, setSavedHandles] = useState<Record<string, string>>({});
    const withHandles = useMemo(
        () => slides.map(s => (s.venueId && savedHandles[s.venueId] ? { ...s, venueHandle: savedHandles[s.venueId] } : s)),
        [slides, savedHandles],
    );

    const generated = useMemo(() => buildCaption(preset, withHandles), [preset, withHandles]);
    const [draft, setDraft] = useState(generated);
    const [dirty, setDirty] = useState(false);
    const [copied, setCopied] = useState<string | null>(null);

    // Follow the selection until you start editing; after that your text wins
    // until you reset it.
    useEffect(() => { if (!dirty) setDraft(generated); }, [generated, dirty]);

    const copy = async (what: string, value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(what);
            setTimeout(() => setCopied(null), 1500);
        } catch {
            setCopied('failed');
        }
    };

    // Slide 1 is the cover, so events start at 2.
    const tagList = withHandles
        .map((s, i) => `${i + 2} · ${s.title.slice(0, 40)} → ${s.venueHandle || '(no handle)'}`)
        .join('\n');

    const missing = useMemo(() => {
        const seen = new Map<string, string>();
        for (const s of withHandles) if (!s.venueHandle && s.venueId && !seen.has(s.venueId)) seen.set(s.venueId, s.venue);
        return Array.from(seen, ([id, name]) => ({ id, name }));
    }, [withHandles]);

    if (!slides.length) return null;

    return (
        <section className="mt-10 rounded-[16px] border border-black/10 p-6">
            <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-space-grotesk text-[20px] font-bold text-ink">Caption</h2>
                <span className={label}>{slides.length} slides · edits stick until you reset</span>
                <div className="ml-auto flex gap-2">
                    {dirty && (
                        <button onClick={() => setDirty(false)} className={`${pill} border-black/30 text-ink/70 hover:border-black/60`}>
                            Reset
                        </button>
                    )}
                    <button onClick={() => copy('tags', tagList)} className={`${pill} border-black/30 text-ink/70 hover:border-black/60`}>
                        {copied === 'tags' ? 'Copied ✓' : 'Copy tag list'}
                    </button>
                    <button onClick={() => copy('caption', draft)} className={`${pill} border-black/40 text-ink hover:bg-ink hover:text-cream`}>
                        {copied === 'caption' ? 'Copied ✓' : 'Copy caption'}
                    </button>
                </div>
            </div>

            <textarea
                value={draft}
                onChange={e => { setDraft(e.target.value); setDirty(true); }}
                rows={Math.min(30, draft.split('\n').length + 1)}
                className="mt-4 w-full rounded-[10px] border border-black/20 bg-white/60 p-4 font-space-mono text-[13px] leading-[1.6] text-ink focus:border-black/60 focus:outline-none"
            />
            {copied === 'failed' && (
                <p className="mt-2 font-space-mono text-[11px] uppercase text-brand">Clipboard blocked. Select the text and copy it by hand.</p>
            )}

            {missing.length > 0 && (
                <div className="mt-5">
                    <div className={label}>
                        No Instagram on file for {missing.length} {missing.length === 1 ? 'venue' : 'venues'}. Add it once and every caption uses it.
                    </div>
                    <div className="mt-3 flex flex-col gap-2">
                        {missing.map(v => (
                            <HandleRow key={v.id} id={v.id} name={v.name}
                                onSaved={h => setSavedHandles(prev => ({ ...prev, [v.id]: h }))} />
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}

function HandleRow({ id, name, onSaved }: { id: string; name: string; onSaved: (h: string) => void }) {
    const [value, setValue] = useState('');
    const [state, setState] = useState<'idle' | 'saving' | 'error'>('idle');
    const handle = normalizeHandle(value);

    const save = async () => {
        if (!handle) return;
        setState('saving');
        try {
            await updateVenue(id, { instagram_handle: handle });
            onSaved(handle);
        } catch {
            setState('error');
        }
    };

    return (
        <form
            onSubmit={e => { e.preventDefault(); save(); }}
            className="flex flex-wrap items-center gap-2"
        >
            <span className="w-[220px] truncate font-space-mono text-[12px] uppercase tracking-[-0.44px] text-ink">{name}</span>
            <input
                value={value}
                onChange={e => { setValue(e.target.value); setState('idle'); }}
                placeholder="@handle or profile link"
                className="w-[240px] rounded-full border border-black/30 bg-transparent px-3 py-1.5 font-space-mono text-[12px] text-ink focus:border-black/60 focus:outline-none"
            />
            <button
                type="submit"
                disabled={!handle || state === 'saving'}
                className="rounded-full border border-black/40 px-3 py-1.5 font-space-mono text-[11px] uppercase tracking-[-0.44px] text-ink hover:bg-ink hover:text-cream disabled:opacity-40"
            >
                {state === 'saving' ? 'Saving…' : 'Save'}
            </button>
            {state === 'error' && <span className="font-space-mono text-[11px] uppercase text-brand">Didn&apos;t save</span>}
        </form>
    );
}
