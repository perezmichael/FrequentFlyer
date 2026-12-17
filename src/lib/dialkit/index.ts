/**
 * Live tuning controls (DialKit), development only.
 *
 * Use this `useDialKit` instead of importing from 'dialkit'. In `next dev` it
 * is DialKit's own hook: values show up in a floating panel, update the
 * component as you drag, and the panel's Save button writes them back into
 * the config object in your source file. In a production build it returns the
 * config's defaults and DialKit is never bundled — the ternary below is on
 * `process.env.NODE_ENV`, which Next replaces with a literal, so webpack drops
 * the `require` in the dead branch along with the ~540 KB of panel code and
 * its stylesheet.
 *
 * Keep the name `useDialKit`: DialKit's Save finds the configs to rewrite by
 * looking for calls with that name. Define the config as a plain object
 * literal (`satisfies DialConfig`) whose defaults are the values the component
 * ships with today, so production looks exactly as it did before.
 *
 * The panel itself is mounted once, in the root layout, by <DialKitRoot />.
 */
import type { DialConfig, ResolvedValues, TransitionConfig } from 'dialkit';

export type { DialConfig, TransitionConfig };

type DialKitHook = <T extends DialConfig>(
    name: string,
    config: T,
    options?: { id?: string; persist?: boolean; onAction?: (path: string) => void },
) => ResolvedValues<T>;

// Inlined on purpose: webpack only removes the dead branch when the condition
// is the NODE_ENV comparison itself, not a variable holding it.
export const useDialKit: DialKitHook =
    process.env.NODE_ENV === 'development'
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        ? require('./dev').useDialKit
        : (_name, config) => resolveDefaults(config);

/** What DialKit's hook would return before anything is edited. */
function resolveDefaults<T extends DialConfig>(config: T): ResolvedValues<T> {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(config)) {
        if (key === '_collapsed') continue;
        if (Array.isArray(entry)) {
            out[key] = entry[0]; // [default, min, max, step?]
        } else if (entry && typeof entry === 'object') {
            const control = entry as { type?: string; default?: unknown; options?: unknown[] };
            if (!control.type) {
                out[key] = resolveDefaults(entry as DialConfig); // folder
            } else if (control.type === 'spring' || control.type === 'easing') {
                out[key] = entry;
            } else if (control.type === 'action' || control.type === 'monitor') {
                // Not values: DialKit leaves these out too.
            } else if ('default' in control) {
                out[key] = control.default;
            } else if (control.type === 'select' && control.options?.length) {
                const first = control.options[0] as string | { value: string };
                out[key] = typeof first === 'string' ? first : first.value;
            }
        } else {
            out[key] = entry;
        }
    }
    return out as ResolvedValues<T>;
}

/**
 * A DialKit easing control as CSS `transition`/`animation` parts. Springs (the
 * panel can switch a curve to one) have no exact CSS equivalent, so they keep
 * their visual duration and fall back to the house ease-out curve.
 */
export function cssTiming(t: TransitionConfig): { duration: string; ease: string } {
    if (t.type === 'easing') {
        return { duration: `${t.duration}s`, ease: `cubic-bezier(${t.ease.join(', ')})` };
    }
    return { duration: `${t.visualDuration ?? 0.3}s`, ease: 'cubic-bezier(0.22, 1, 0.36, 1)' };
}

/** A DialKit easing or spring control's length in seconds, for JS timers. */
export function cssSeconds(t: TransitionConfig): number {
    return t.type === 'easing' ? t.duration : t.visualDuration ?? 0.3;
}
