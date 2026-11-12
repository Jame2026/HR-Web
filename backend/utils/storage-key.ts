/**
 * New object keys are grouped by file type (`avatars/` or `documents/`).
 * Authorization still uses the original feature path nested inside that
 * grouping, and legacy keys remain readable while the bucket is migrated.
 */
export function getStorageScopeSegments(key: string): string[] {
  const segments = key.split('/');
  return ['avatars', 'documents'].includes(segments[0]) ? segments.slice(1) : segments;
}
