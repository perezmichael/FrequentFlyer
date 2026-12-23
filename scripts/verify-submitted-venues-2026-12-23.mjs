/**
 * Pin the three NYE picks that came in through the public /create form.
 *
 * Hyde Sunset, W Hollywood and Poppy Nightclub were submitted on 12/21 and
 * landed quarantined (metadata.verified = false, the address only under
 * metadata.submitted_address, no lat/lng), so their events had no map pin.
 * Each submitted address was checked against the venue's own listing:
 * - Hyde Sunset: 8117 W Sunset Blvd (SBE).
 * - W Hollywood: 6250 Hollywood Blvd (Marriott). It's in Hollywood, not WeHo.
 * - Poppy: 755 N La Cienega Blvd, the h.wood Group club in WeHo.
 * Submitted Instagram handles are left unsaved until confirmed.
 *
 * Usage:
 *   node scripts/verify-submitted-venues-2026-12-23.mjs --dry-run
 *   node scripts/verify-submitted-venues-2026-12-23.mjs
 */

import { createClient } from '@supabase/supabase-js';

const DRY = process.argv.includes('--dry-run');
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

const VERIFY = [
    {
        id: 'ef24bb2b-cd68-4547-85a4-28226b619076', // NYE | OhGeesy, 12/31
        name: 'Hyde Sunset',
        address: '8117 W Sunset Blvd, Los Angeles, CA 90046',
        url: 'https://www.sbe.com/nightlife/hyde/hyde-sunset/',
    },
    {
        id: 'd732e402-38de-4508-9287-776716b42050', // NYE | W Hollywood, 12/31
        name: 'W Hollywood',
        address: '6250 Hollywood Blvd, Los Angeles, CA 90028',
        url: 'https://www.marriott.com/en-us/hotels/laxwh-w-hollywood/overview/',
    },
    {
        id: '29008b41-9a91-4c2c-84fd-625c080155d5', // NYE | G Herbo, 12/31
        name: 'Poppy Nightclub',
        address: '755 N La Cienega Blvd, West Hollywood, CA 90069',
        // Nominatim has no house numbers on this stretch of La Cienega and
        // returns a point about 800 m north (34.0924). This is the US Census
        // geocoder's match for the exact address.
        lat: 34.085098,
        lng: -118.376544,
    },
];

async function geocode(query) {
    const u = new URL('https://nominatim.openstreetmap.org/search');
    u.searchParams.set('q', query);
    u.searchParams.set('format', 'json');
    u.searchParams.set('limit', '1');
    const resp = await fetch(u, {
        headers: { 'User-Agent': 'FrequentFlyerLA/1.0 (https://frequentflyerla.com)' },
        signal: AbortSignal.timeout(15_000),
    });
    await new Promise(r => setTimeout(r, 1100)); // one request per second
    const hit = resp.ok ? (await resp.json())?.[0] : null;
    if (!hit) return null;
    const lat = Number(hit.lat), lng = Number(hit.lon);
    if (!(lat > 33.6 && lat < 34.4 && lng > -118.9 && lng < -117.6)) return null;
    return { lat, lng };
}

const fmt = g => (g ? `${g.lat.toFixed(4)}, ${g.lng.toFixed(4)}` : 'NO PIN');

async function main() {
    if (DRY) console.log('— DRY RUN, nothing will be written —\n');

    for (const v of VERIFY) {
        if (v.hold && !(v.lat && v.lng)) { console.log(`hold   ${v.name}: needs an exact lat/lng`); continue; }
        const { data: row, error } = await supabase
            .from('venues').select('id, name, address, lat, lng, url, instagram_handle, metadata')
            .eq('id', v.id).single();
        if (error || !row) { console.log(`skip   ${v.name}: not found`); continue; }

        const geo = v.lat && v.lng ? { lat: v.lat, lng: v.lng }
            : row.lat && row.lng ? { lat: row.lat, lng: row.lng }
            : await geocode(v.geocodeQuery || v.address);
        const patch = {
            address: row.address || v.address,
            metadata: { ...(row.metadata || {}), verified: true },
        };
        if (geo) Object.assign(patch, { lat: geo.lat, lng: geo.lng });
        if (v.url && !row.url) patch.url = v.url;
        if (v.instagram && !row.instagram_handle) patch.instagram_handle = v.instagram;

        console.log(`verify ${row.name.padEnd(32)} ${patch.address}  → ${fmt(geo)}`);
        if (!DRY) {
            const { error: upErr } = await supabase.from('venues').update(patch).eq('id', v.id);
            if (upErr) throw upErr;
        }
    }

    if (DRY) console.log('\nNothing was written. Re-run without --dry-run to apply.');
}

main().catch(err => { console.error(err); process.exit(1); });
