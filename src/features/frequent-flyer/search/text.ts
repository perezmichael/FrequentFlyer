/**
 * Text normalization and fuzzy matching shared by the parser and the ranker.
 * Both sides must normalize identically, or "Stand-Up" in an event and
 * "stand up" in a query will never meet.
 */

// No regex lookbehind anywhere in this file: Safari before 16.4 fails to
// PARSE it, which would take down the whole home-page bundle, not just search.
export function normalize(text: string): string {
    return (text || '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '') // strip accents: "Aimé" → "aime"
        .replace(/[’'`]/g, '')           // "what's" → "whats"
        .replace(/&/g, ' and ')
        // Keep "7:30" and "17.85" intact; every other dot or colon is
        // punctuation. Protected with placeholders, then restored.
        .replace(/(\d)\.(\d)/g, '$1\u0001$2')
        .replace(/(\d):(\d)/g, '$1\u0002$2')
        // Hyphens become spaces: "stand-up" and "stand up" must be one thing,
        // and compact() covers "standup".
        .replace(/[^a-z0-9$/\u0001\u0002\s]/g, ' ')
        .replace(/\u0001/g, '.')
        .replace(/\u0002/g, ':')
        .replace(/\s+/g, ' ')
        .trim();
}

export function tokenize(text: string): string[] {
    return normalize(text).split(' ').filter(Boolean);
}

/** Without spaces or hyphens: "silver lake" and "silverlake" compare equal. */
export function compact(text: string): string {
    return normalize(text).replace(/[\s-]+/g, '');
}

/** Damerau-Levenshtein (optimal string alignment), capped for speed. */
export function editDistance(a: string, b: string, max = 3): number {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const prev2: number[] = new Array(b.length + 1).fill(0);
    let prev: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const cur: number[] = [i];
        let rowMin = i;
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                v = Math.min(v, prev2[j - 2] + 1);
            }
            cur[j] = v;
            if (v < rowMin) rowMin = v;
        }
        if (rowMin > max) return max + 1;
        for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
        prev = cur;
    }
    return prev[b.length];
}

/** How many typos a word of this length tolerates. Short words get none, or
 *  "art" would match "bar" and "fri" would match "fry". */
export function typoBudget(len: number): number {
    if (len >= 8) return 2;
    if (len >= 5) return 1;
    return 0;
}

export function fuzzyEqual(a: string, b: string): boolean {
    const budget = typoBudget(Math.min(a.length, b.length));
    if (budget === 0) return a === b;
    return editDistance(a, b, budget) <= budget;
}

/** "bands" → "band", "parties" → "party". Crude on purpose: it only has to
 *  make a query word and an event word meet. */
export function stem(word: string): string {
    if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
    if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
    return word;
}
