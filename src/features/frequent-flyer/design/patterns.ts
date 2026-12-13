/**
 * Frequent Flyer — reusable className patterns (source of truth).
 *
 * These are the canonical class strings for the handful of UI primitives that
 * repeat across the app. Import them instead of re-typing the strings so the
 * brand stays consistent and a single edit propagates everywhere.
 *
 * The /design page renders each of these live, so it can never drift from the
 * code that ships.
 *
 * Conventions baked in here:
 *   - Space Mono, UPPERCASE, tight negative tracking for all labels/controls.
 *   - Ink-on-cream by default; solid black fills invert to cream text.
 *   - Pills are fully rounded with hairline ink borders.
 */

/** Top-nav text link (home, events, map, …). Hover slips a brick ghost out
 *  from under the ink (riso misregistration — see .misreg in globals.css). */
export const navLink =
    'misreg font-space-mono leading-[1.25] not-italic text-[16px] text-black tracking-[-0.64px] uppercase hover:underline underline-offset-4 decoration-2';

/** Primary call-to-action pill ("+ create"): outline that inverts on hover. */
export const createPill =
    'font-space-mono leading-none not-italic text-[15px] text-black tracking-[-0.64px] uppercase border border-black/40 rounded-full px-5 py-2.5 hover:bg-ink hover:text-cream transition-[color,background-color,transform] duration-150 active:scale-95 no-underline whitespace-nowrap inline-block';

/** Small filter pill base (day-of-week / neighborhood filters). */
export const filterPillBase =
    'font-space-mono text-[11px] uppercase tracking-[-0.44px] px-[12px] py-[6px] rounded-full border transition-[color,background-color,border-color,transform] duration-150 active:scale-95 whitespace-nowrap cursor-pointer';

/** Filter pill — selected state. */
export const filterPillActive = 'bg-black text-[#FFFAEB] border-black';

/** Filter pill — unselected state. */
export const filterPillInactive = 'bg-transparent text-black border-black/30 hover:border-black';

/** Convenience: full filter-pill className for a given active state. */
export function filterPill(active: boolean): string {
    return `${filterPillBase} ${active ? filterPillActive : filterPillInactive}`;
}

/** Text input as a pill (newsletter email field). 16px so iOS Safari doesn't
 *  zoom the page on focus; mono but not uppercase, since people type into it.
 *  The `!` overrides beat the global :focus-visible rule (unlayered, so it
 *  wins over utilities), which would otherwise square the pill off on focus. */
export const inputPill =
    'font-space-mono text-[16px] tracking-[-0.44px] text-ink placeholder:text-black/40 bg-transparent border border-black/40 !rounded-full px-5 py-2.5 !outline-none focus:border-black focus-visible:ring-2 focus-visible:ring-brand/40 transition-colors duration-150 w-full min-w-0';

/** Solid primary submit pill: the filled counterpart to createPill, for the
 *  one action a form exists to take. */
export const solidPill =
    'font-space-mono leading-none text-[15px] tracking-[-0.64px] uppercase bg-ink text-cream border border-ink rounded-full px-5 py-2.5 hover:bg-transparent hover:text-ink transition-[color,background-color,transform] duration-150 active:scale-95 whitespace-nowrap disabled:opacity-50 disabled:pointer-events-none';

/** The home page's search bar: a tall pill that holds an icon, the input and
 *  a clear button. Focus is shown on the pill (focus-within), not the bare
 *  input, so the whole capsule lights up as one control. */
export const searchPill =
    'flex items-center gap-[10px] w-full min-w-0 bg-cream border border-black/40 rounded-full pl-[16px] pr-[6px] h-[48px] transition-[border-color,box-shadow] duration-150 hover:border-black focus-within:border-black focus-within:ring-2 focus-within:ring-brand/30';

/** The input inside searchPill. 16px so iOS Safari doesn't zoom on focus;
 *  `!outline-none` beats the global :focus-visible rule like inputPill does. */
export const searchInput =
    'flex-1 min-w-0 bg-transparent font-space-mono text-[16px] tracking-[-0.44px] text-ink placeholder:text-black/45 !outline-none';

/** A filter the search understood, shown back as a removable pill. Solid
 *  like an active filterPill, because it IS an active filter. */
export const chipRemovable =
    `${filterPillBase} ${filterPillActive} inline-flex items-center gap-[6px] pr-[8px] hover:bg-ink/85`;
