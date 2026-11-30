/**
 * MinIO buckets keep two roots (`public/` for photos, `private/` for every
 * other object). New object keys are then grouped by file type (`avatars/` or
 * `documents/`). Authorization still uses the original feature path nested
 * inside those groupings, and legacy keys remain readable while the bucket is
 * migrated.
 */
const STORAGE_ROOTS = ['public', 'private'];

export function getStorageScopeSegments(key: string): string[] {
  const segments = key.split('/');
  const rooted = STORAGE_ROOTS.includes(segments[0]) ? segments.slice(1) : segments;
  return ['avatars', 'documents'].includes(rooted[0]) ? rooted.slice(1) : rooted;
}
