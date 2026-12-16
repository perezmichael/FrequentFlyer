/**
 * Promote the older venues created by public /create submissions (Sept–Nov).
 *
 * Same treatment as verify-submitted-venues-2026-12-16.mjs: each address was
 * checked by hand, then the row gets its address, a map pin and verified=true.
 *
 * Left quarantined on purpose:
 *   - Topanga Dreaming: the address is a private house.
 *   - Catalina King: a boat at Rainbow Harbor that couldn't be confirmed.
 *   - Above the Bridge: address "given upon ticket purchase"; its only event
 *     was rejected.
 * Deleted: a venue literally named "new", with no events.
 *
 * Usage:
 *   node scripts/verify-submitted-venues-backlog.mjs --dry-run
 *   node scripts/verify-submitted-venues-backlog.mjs
 */

import { createClient } from '@supabase/supabase-js';

const DRY = process.argv.includes('--dry-run');
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

const VERIFY = [
    { id: '8285e331-94b0-486a-b9ed-167347d5bb36', name: 'Viola Floral', address: '916 Colorado Ave, Santa Monica, CA 90401' },
    { id: '30714e3e-3fbe-447a-a8b7-ded74e1f4e66', name: 'Patchwork', address: '4652 W Washington Blvd, Los Angeles, CA 90016', neighborhood: 'Mid-City' },
    { id: '1564d6f5-ebd2-4d8e-9ffe-a6f2e901ce68', name: 'El Compadre', address: '1449 W Sunset Blvd, Los Angeles, CA 90026' },
    { id: '78cc5c72-26bd-41fd-a741-e0d17dbfd015', name: 'Craft Contemporary Museum', address: '5814 Wilshire Blvd, Los Angeles, CA 90036', url: 'https://www.craftcontemporary.org' },
    { id: 'ab1b42b6-922e-4719-bc66-54dff54403aa', name: 'Now Instant Image Hall', address: '939 Chung King Rd, Los Angeles, CA 90012', url: 'https://now-instant.la', instagram: '@now_instant' },
    { id: 'dfc28eff-23ed-42f1-836f-12e12bf4f6ef', name: 'Junior High', address: '603 S Brand Blvd, Glendale, CA 91204' },
    { id: '691f62d8-cfa7-4b22-b8a7-44b4ad72218f', name: 'Hudson Theatre', address: '6539 Santa Monica Blvd, Los Angeles, CA 90038' },
    { id: '02542f1e-80bf-4208-bbe9-4c56b119aa24', name: 'Catch One', address: '4067 W Pico Blvd, Los Angeles, CA 90019' },
    { id: 'b5cd8fc7-5564-42ab-a185-9f98c1474e8f', name: 'Hotel Clark', address: '426 S Hill St, Los Angeles, CA 90013' },
    { id: 'afae941d-9883-4e3a-89b0-0fce16eb363a', name: 'Vintage Synthesizer Museum', address: '1200 N Avenue 54, Los Angeles, CA 90042' },
    { id: 'e986e87a-071f-43dd-99e8-5c0d450aa373', name: 'Stomping Ground LA', address: '5453 Alhambra Ave, Los Angeles, CA 90032' },
    { id: '56ec5f37-37a0-49e5-9070-bec469285f75', name: 'The Globe Theatre', address: '740 S Broadway, Los Angeles, CA 90014' },
    { id: 'dc8cf62a-b1b3-41a3-b5a0-466ecc6bb0cd', name: 'Burden of Proof', address: '1012 Mission St, Ste B, South Pasadena, CA 91030', geocodeQuery: '1012 Mission St, South Pasadena, CA 91030' },
];

const JUNK = { id: 'baf2a8e7-7665-4ee3-aacc-ea7f03570b92', name: 'new' };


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
        const { data: row, error } = await supabase
            .from('venues').select('id, name, address, lat, lng, url, instagram_handle, metadata')
            .eq('id', v.id).single();
        if (error || !row) { console.log(`skip   ${v.name}: not found`); continue; }

        const geo = row.lat && row.lng ? { lat: row.lat, lng: row.lng } : await geocode(v.geocodeQuery || v.address);
        const patch = {
            address: row.address || v.address,
            metadata: { ...(row.metadata || {}), verified: true },
        };
        if (geo) Object.assign(patch, { lat: geo.lat, lng: geo.lng });
        if (v.neighborhood) patch.neighborhood = v.neighborhood;
        if (v.url && !row.url) patch.url = v.url;
        if (v.instagram && !row.instagram_handle) patch.instagram_handle = v.instagram;

        console.log(`verify ${row.name.padEnd(32)} ${patch.address}  → ${fmt(geo)}`);
        if (!DRY) {
            const { error: upErr } = await supabase.from('venues').update(patch).eq('id', v.id);
            if (upErr) throw upErr;
        }
    }

    // A junk row from before the quarantine existed. Delete only if unused.
    const { count } = await supabase.from('events')
        .select('id', { count: 'exact', head: true }).eq('venue_id', JUNK.id);
    if (count === 0) {
        console.log(`venue  - "${JUNK.name}" (junk row, no events)`);
        if (!DRY) {
            const { error } = await supabase.from('venues').delete().eq('id', JUNK.id).eq('name', JUNK.name);
            if (error) throw error;
        }
    } else if (count) {
        console.log(`keep   "${JUNK.name}": ${count} event(s) use it`);
    }

    if (DRY) console.log('\nNothing was written. Re-run without --dry-run to apply.');
}

main().catch(err => { console.error(err); process.exit(1); });
