/**
 * Promote the venues behind this month's public /create submissions.
 *
 * A venue typed into the public form lands quarantined (metadata.verified =
 * false, the address only under metadata.submitted_address, no map pin). Each
 * one below was checked by hand. This script fills in the address, pins it and
 * marks it verified, the same thing /admin/venues does one row at a time.
 *
 * Operation Santa was submitted with "Pasadena + Altadena" as its venue, which
 * is a delivery area, not a place. It moves to the Pasadena Scottish Rite
 * Center, where volunteer teams check in, and the placeholder row is deleted
 * once nothing points at it.
 *
 * Usage:
 *   node scripts/verify-submitted-venues-2026-12-16.mjs --dry-run
 *   node scripts/verify-submitted-venues-2026-12-16.mjs
 */

import { createClient } from '@supabase/supabase-js';

const DRY = process.argv.includes('--dry-run');
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

const VERIFY = [
    {
        id: '803043cd-82b8-4e80-8c30-2d6285a349a5', // UEW FTW 2027, 1/30
        name: 'Classic Hall',
        address: '132 E Florence Ave, Los Angeles, CA 90003',
    },
    {
        id: '374bd393-e2db-491f-8f48-bcdc927b739b', // Epic 8 Invitational, 1/9
        name: 'Esther Snyder Community Center',
        address: '4100 Baldwin Park Blvd, Baldwin Park, CA 91706',
        url: 'https://www.baldwinpark.com/Facilities/Facility/Details/Esther-Snyder-Community-Center-3',
    },
    {
        id: 'd46fc10f-1046-40e0-862f-909778611b94', // Walk With Me, Brother, Wednesdays from 1/6
        name: 'Manhattan Beach Pier',
        address: '2 Manhattan Beach Blvd, Manhattan Beach, CA 90266',
        geocodeQuery: 'Manhattan Beach Pier, Manhattan Beach, CA',
    },
    {
        id: 'dc094304-0da1-4d56-a9d9-a1264c3d2fa9', // '90s Party, 12/12
        name: 'POPULAR',
        address: '18047 Ventura Blvd, Encino, CA 91316',
        url: 'https://popular-encino.com',
        instagram: '@popular_encino',
    },
];

const SANTA = {
    eventName: 'Operation Santa: Be a Santa on Christmas Eve',
    placeholderId: null, // looked up by name below
    placeholderName: 'Pasadena + Altadena',
    venue: {
        name: 'Pasadena Scottish Rite Center',
        neighborhood: 'Pasadena',
        address: '150 N Madison Ave, Pasadena, CA 91101',
        url: 'https://pasadenajaycees.org/operation-santa/',
    },
};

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
        if (v.url && !row.url) patch.url = v.url;
        if (v.instagram && !row.instagram_handle) patch.instagram_handle = v.instagram;

        console.log(`verify ${row.name.padEnd(32)} ${patch.address}  → ${fmt(geo)}`);
        if (!DRY) {
            const { error: upErr } = await supabase.from('venues').update(patch).eq('id', v.id);
            if (upErr) throw upErr;
        }
    }

    // Operation Santa: real venue in place of the delivery-area placeholder.
    const { data: existing } = await supabase
        .from('venues').select('id').eq('name', SANTA.venue.name).maybeSingle();
    let venueId = existing?.id;
    if (!venueId) {
        const geo = await geocode(SANTA.venue.address);
        console.log(`venue  + ${SANTA.venue.name}  ${SANTA.venue.address}  → ${fmt(geo)}`);
        if (!DRY) {
            const { data, error } = await supabase.from('venues').insert({
                ...SANTA.venue,
                ...(geo ? { lat: geo.lat, lng: geo.lng } : {}),
                metadata: { added_from: 'public submission venue fix (operation santa)' },
            }).select('id').single();
            if (error) throw error;
            venueId = data.id;
        }
    }

    const { data: placeholder } = await supabase
        .from('venues').select('id').eq('name', SANTA.placeholderName).maybeSingle();
    if (placeholder) {
        console.log(`event  ~ ${SANTA.eventName} → ${SANTA.venue.name}`);
        if (!DRY) {
            const { error } = await supabase.from('events')
                .update({ venue_id: venueId })
                .eq('venue_id', placeholder.id).eq('event_name', SANTA.eventName);
            if (error) throw error;
        }
        const { count } = await supabase.from('events')
            .select('id', { count: 'exact', head: true }).eq('venue_id', placeholder.id);
        if (DRY || count === 0) {
            console.log(`venue  - ${SANTA.placeholderName} (placeholder, no events left)`);
            if (!DRY) {
                const { error } = await supabase.from('venues').delete().eq('id', placeholder.id);
                if (error) throw error;
            }
        } else {
            console.log(`keep   ${SANTA.placeholderName}: ${count} other event(s) still use it`);
        }
    }

    if (DRY) console.log('\nNothing was written. Re-run without --dry-run to apply.');
}

main().catch(err => { console.error(err); process.exit(1); });
