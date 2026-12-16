import { NextResponse } from 'next/server';
import { SchemaType, type ResponseSchema } from '@google/generative-ai';
import { genAI, GEMINI_MODEL } from '@/lib/gemini';
import { clientKey, rateLimit, rateLimitHeaders } from '@/lib/rateLimit';
import { TOPICS } from '@/features/frequent-flyer/search/lexicon';
import { sanitizeReading } from '@/features/frequent-flyer/search/ai';

/**
 * GET /api/search?q=…&today=YYYY-MM-DD — the model's reading of a search.
 *
 * The home page already answers every keystroke locally (dates, places,
 * prices, topic synonyms, typos). This endpoint only covers what that can't:
 * vague or roundabout asks such as "something low key for a first date" or
 * "where can my mom hear 70s music". It returns filters and related words,
 * never results. The browser still does the matching against the live feed,
 * so the model can't invent an event.
 *
 * `today` is part of the URL because the answer depends on it ("this
 * weekend"). That also makes the response cacheable at the CDN per query per
 * day, so a common search costs one model call a day rather than one per
 * visitor.
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_Q = 160;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const MODEL_TIMEOUT_MS = 7000;

// Per-instance memo in front of the CDN, for the burst of identical queries a
// cache miss can produce. Bounded, oldest out first.
const memo = new Map<string, unknown>();
const MEMO_MAX = 500;

const schema: ResponseSchema = {
    type: SchemaType.OBJECT,
    properties: {
        summary: { type: SchemaType.STRING, description: 'How you read the request, under 60 characters, lowercase, no trailing period. E.g. "chill live music, friday night, silver lake".' },
        mustMatch: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING }, description: 'Only proper names that must literally appear: an artist, venue, or event title the person named. Usually empty.' },
        related: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING }, description: '6-14 lowercase words or two-word phrases likely to appear in the title, category or description of a matching LA event listing.' },
        topics: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING, format: 'enum', enum: TOPICS.map(t => t.key) } },
        neighborhoods: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING }, description: 'Los Angeles neighborhood names the person asked for. For a region ("eastside") list its neighborhoods. Empty if none.' },
        dateFrom: { type: SchemaType.STRING, description: 'YYYY-MM-DD, or empty string if no date was asked for.' },
        dateTo: { type: SchemaType.STRING, description: 'YYYY-MM-DD inclusive, or empty string.' },
        weekdays: { type: SchemaType.ARRAY, items: { type: SchemaType.INTEGER }, description: 'Only for recurring asks like "fridays": 0=Sunday … 6=Saturday.' },
        timeOfDay: { type: SchemaType.STRING, format: 'enum', enum: ['none', 'morning', 'afternoon', 'evening', 'late'] },
        free: { type: SchemaType.BOOLEAN },
        maxPrice: { type: SchemaType.NUMBER, description: 'Dollar ceiling if one was given or implied ("cheap" = 15). 0 if none.' },
        nearMe: { type: SchemaType.BOOLEAN },
    },
    required: ['summary', 'mustMatch', 'related', 'topics', 'neighborhoods', 'dateFrom', 'dateTo', 'weekdays', 'timeOfDay', 'free', 'maxPrice', 'nearMe'],
};

// Fixed and free of user text. The query arrives as a separate user turn, so
// a query phrased as instructions is still just a query.
const SYSTEM = [
    'You turn a search typed into an events listing for Los Angeles into structured filters.',
    'The listings are mostly independent shows: live music, comedy, DJ and dance nights, art openings, markets, workshops, film, readings, happy hours.',
    'Fill only what the person actually asked for or clearly implied; leave the rest empty, false or 0.',
    'Resolve relative dates against the given today date. "Tonight" means today with timeOfDay evening. A weekend is Friday through Sunday.',
    'Put vague intents (a mood, an occasion, a kind of person) into related words that would literally appear in real listings, not into mustMatch.',
    'Never answer the question or recommend events yourself; only describe the filters.',
].join(' ');

const json = (body: unknown, status: number, headers: Record<string, string> = {}) =>
    NextResponse.json(body, { status, headers });

export async function GET(request: Request) {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().slice(0, MAX_Q);
    const today = url.searchParams.get('today') ?? '';
    if (q.length < 2 || !ISO.test(today)) return json({ error: 'Expected q and today=YYYY-MM-DD.' }, 400);

    // No key, no feature: the page keeps its local search and stops asking.
    if (!process.env.GEMINI_API_KEY) return json({ error: 'AI search is not configured.' }, 503);

    const key = `${today}|${q.toLowerCase()}`;
    const hit = memo.get(key);
    if (hit) return json(hit, 200, { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600' });

    // Separate bucket from the public API's, keyed the same way.
    const limit = rateLimit(`search:${clientKey(request)}`);
    if (!limit.ok) {
        return json({ error: 'Too many searches. Try again in a minute.' }, 429, {
            ...rateLimitHeaders(limit), 'Retry-After': String(limit.retryAfter),
        });
    }

    try {
        const model = genAI.getGenerativeModel({
            model: GEMINI_MODEL,
            systemInstruction: SYSTEM,
            generationConfig: {
                responseMimeType: 'application/json',
                responseSchema: schema,
                temperature: 0.2,
                maxOutputTokens: 600,
            },
        });
        const weekday = new Date(`${today}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
        const call = model.generateContent({
            contents: [{ role: 'user', parts: [{ text: `Today is ${weekday}, ${today}.\nSearch: ${q}` }] }],
        });
        const timeout = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('timeout')), MODEL_TIMEOUT_MS));
        const result = await Promise.race([call, timeout]);
        const reading = sanitizeReading(JSON.parse(result.response.text()));

        if (memo.size >= MEMO_MAX) memo.delete(memo.keys().next().value as string);
        memo.set(key, reading);
        return json(reading, 200, { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=3600' });
    } catch (e) {
        console.error('AI search error:', e instanceof Error ? e.message : e);
        // Not cached: a blip shouldn't stick for a day.
        return json({ error: 'AI search is unavailable right now.' }, 502, { 'Cache-Control': 'no-store' });
    }
}
