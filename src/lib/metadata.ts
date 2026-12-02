/**
 * Read a jsonb `metadata` value as a plain object, whatever is stored.
 *
 * `{ ...(row.metadata || {}) }` is the merge idiom used everywhere, and it is
 * only safe for objects. Spreading a string yields { 0: 'h', 1: 't', ... }, so
 * one bad row turns into a corrupted object on the next merge-write. 27 events
 * had a bare flyer URL stored as metadata (Aug–Sep 2026); the database now
 * rejects that (db/schema_metadata_object_and_date_horizon.sql), and this keeps
 * any value that predates the constraint from spreading.
 */
export function asMetadataObject(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? { ...(value as Record<string, unknown>) }
        : {};
}
