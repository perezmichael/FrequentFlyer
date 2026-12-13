'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { searchPill, searchInput, chipRemovable } from '@/features/frequent-flyer/design/patterns';

export interface SearchSuggestion {
    kind: 'example' | 'place' | 'venue' | 'event';
    label: string;
    /** Secondary text: a date, a neighborhood, a count. */
    sub?: string;
    /** What picking it puts in the box (examples, places, venues). */
    value?: string;
    /** Events open directly rather than searching. */
    eventId?: string;
}

export interface UnderstoodChip {
    key: string;
    label: string;
    onRemove: () => void;
}

export type AiState = 'idle' | 'thinking' | 'ready' | 'off';

interface SmartSearchProps {
    value: string;
    onChange: (value: string) => void;
    /** Enter, or an example picked: search now, AI included. */
    onSubmit: (value: string) => void;
    onPick: (s: SearchSuggestion) => void;
    suggestions: SearchSuggestion[];
    chips: UnderstoodChip[];
    aiState: AiState;
    /** The model's one-line reading, shown once it answers. */
    aiSummary: string | null;
    /** Drop the model's reading for this query and use the words as typed. */
    onDismissAi: () => void;
    resultCount: number;
}

const KIND_LABEL: Record<SearchSuggestion['kind'], string> = {
    example: 'Try', place: 'Area', venue: 'Venue', event: 'Event',
};

// Rotated through the empty box: placeholders are the only instructions most
// people read, and one example per few seconds shows the range without a
// paragraph of help text.
const PLACEHOLDERS = [
    'comedy tonight',
    'free this weekend',
    'live music in echo park',
    'dance party saturday',
    'something chill for a date',
    'an artist, a venue, a vibe…',
];

export default function SmartSearch({
    value, onChange, onSubmit, onPick, suggestions, chips,
    aiState, aiSummary, onDismissAi, resultCount,
}: SmartSearchProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const [ph, setPh] = useState(0);
    const listId = useId();

    useEffect(() => {
        if (value) return;
        const t = setInterval(() => setPh(p => (p + 1) % PLACEHOLDERS.length), 3200);
        return () => clearInterval(t);
    }, [value]);

    // "/" focuses search from anywhere on the page, unless you're already
    // typing somewhere.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
            const el = document.activeElement as HTMLElement | null;
            if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
            e.preventDefault();
            inputRef.current?.focus();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Close on outside tap. Blur alone would close it before a suggestion's
    // click lands.
    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('pointerdown', onDown);
        return () => document.removeEventListener('pointerdown', onDown);
    }, [open]);

    useEffect(() => { setActive(-1); }, [value]);

    const pick = (s: SearchSuggestion) => {
        onPick(s);
        setOpen(false);
        // Keep the keyboard up on mobile only when there's more to type.
        if (s.kind === 'event') inputRef.current?.blur();
    };

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault(); setOpen(true);
            setActive(a => Math.min(a + 1, suggestions.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive(a => Math.max(a - 1, -1));
        } else if (e.key === 'Escape') {
            if (open) setOpen(false);
            else if (value) onChange('');
            else inputRef.current?.blur();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (open && active >= 0 && suggestions[active]) pick(suggestions[active]);
            else { onSubmit(value); setOpen(false); inputRef.current?.blur(); }
        }
    };

    const showList = open && suggestions.length > 0;

    return (
        <div ref={rootRef} className="relative">
            <form role="search" onSubmit={e => { e.preventDefault(); onSubmit(value); setOpen(false); }}>
                <div className={searchPill}>
                    <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="shrink-0 text-ink">
                        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                    </svg>
                    <input
                        ref={inputRef}
                        type="search"
                        inputMode="search"
                        enterKeyHint="search"
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                        className={`${searchInput} [&::-webkit-search-cancel-button]:hidden`}
                        placeholder={PLACEHOLDERS[ph]}
                        aria-label="Search events: try a day, a neighborhood, a kind of night, an artist or a venue"
                        role="combobox"
                        aria-expanded={showList}
                        aria-controls={listId}
                        aria-autocomplete="list"
                        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                        value={value}
                        onChange={e => { onChange(e.target.value); setOpen(true); }}
                        onFocus={() => setOpen(true)}
                        onKeyDown={onKeyDown}
                    />
                    {aiState === 'thinking' && (
                        <span className="shrink-0 font-space-mono text-[11px] uppercase tracking-[-0.44px] text-brand animate-pulse" aria-live="polite">
                            ✦ reading
                        </span>
                    )}
                    {value ? (
                        <button
                            type="button"
                            onClick={() => { onChange(''); inputRef.current?.focus(); }}
                            className="shrink-0 w-[36px] h-[36px] rounded-full flex items-center justify-center text-black/60 hover:bg-black/5 hover:text-ink"
                            aria-label="Clear search"
                        >
                            ✕
                        </button>
                    ) : (
                        <kbd className="hidden md:inline-flex shrink-0 mr-[8px] font-space-mono text-[11px] text-black/40 border border-black/20 rounded-[6px] px-[6px] py-[1px]" aria-hidden>/</kbd>
                    )}
                </div>
            </form>

            {/* Above the dropdown, not under it: what the search understood
                is the feedback that matters while typing. */}
            {(chips.length > 0 || aiSummary) && (
                <div className="mt-[10px] flex flex-wrap items-center gap-[6px]" aria-live="polite">
                    {chips.map(c => (
                        <button key={c.key} type="button" className={chipRemovable} onClick={c.onRemove} aria-label={`Remove ${c.label}`}>
                            {c.label}<span aria-hidden className="opacity-70">✕</span>
                        </button>
                    ))}
                    {aiSummary && (
                        <span className="font-space-mono text-[11px] uppercase tracking-[-0.44px] text-black/55 ml-[2px]">
                            <span className="text-brand">✦</span> read as “{aiSummary}” ·{' '}
                            <button type="button" onClick={onDismissAi} className="underline underline-offset-2 hover:text-ink">
                                exact words
                            </button>
                        </span>
                    )}
                </div>
            )}

            {showList && (
                <ul
                    id={listId}
                    role="listbox"
                    className="absolute left-0 right-0 top-[calc(100%+6px)] z-[1200] bg-cream border border-black/40 rounded-[22px] py-[8px] shadow-[0_12px_32px_rgba(26,26,26,0.14)] max-h-[60vh] overflow-y-auto"
                >
                    {suggestions.map((s, i) => (
                        <li
                            key={`${s.kind}-${s.eventId ?? s.value ?? s.label}`}
                            id={`${listId}-${i}`}
                            role="option"
                            aria-selected={i === active}
                            onPointerEnter={() => setActive(i)}
                            onClick={() => pick(s)}
                            className={`flex items-baseline gap-[10px] px-[18px] py-[9px] cursor-pointer ${i === active ? 'bg-black/[0.06]' : ''}`}
                        >
                            <span className="w-[44px] shrink-0 font-space-mono text-[10px] uppercase tracking-[-0.4px] text-black/45">
                                {KIND_LABEL[s.kind]}
                            </span>
                            <span className="min-w-0 flex-1 truncate font-space-mono text-[14px] tracking-[-0.44px] text-ink">
                                {s.label}
                            </span>
                            {s.sub && (
                                <span className="shrink-0 font-space-mono text-[11px] uppercase tracking-[-0.44px] text-black/45">
                                    {s.sub}
                                </span>
                            )}
                        </li>
                    ))}
                    {value.trim() && (
                        <li className="px-[18px] pt-[8px] mt-[4px] border-t border-black/10 font-space-mono text-[11px] uppercase tracking-[-0.44px] text-black/45">
                            ↵ to see {resultCount} {resultCount === 1 ? 'result' : 'results'}
                        </li>
                    )}
                </ul>
            )}

        </div>
    );
}
