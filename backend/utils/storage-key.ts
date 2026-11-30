/**
<<<<<<< HEAD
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
=======
 * Uploads arrive as logical keys grouped by file type (`avatars/` for images,
 * `documents/` for everything else) followed by the feature path, e.g.
 * `documents/missions/attachments/<file>`.
 *
 * On MinIO they are stored by module: documents under `private/<module>/`,
 * images under `public/<module>/` (e.g. `private/missions/attachments/<file>`).
 * Authorization always works on the feature path, so stored keys are mapped
 * back before guards inspect them. Legacy `avatars/` and `documents/` keys
 * remain readable.
 */

/** Feature path prefix -> module folder, where they differ. Longest prefix wins. */
const PRIVATE_MODULES: ReadonlyArray<readonly [string, string]> = [
  ['assets', 'it-assets-docs'],
  ['company-documents', 'company-docs'],
  ['disciplinary/warnings', 'warnings'],
  ['employees/nssf', 'nssf'],
  ['employees/exits', 'exits'],
  ['candidates/offers', 'offer-letters'],
  ['candidates', 'recruitment'],
  ['onboarding-documents', 'onboarding'],
  ['time-requests', 'attendance'],
];
const PUBLIC_MODULES: ReadonlyArray<readonly [string, string]> = [
  ['assets', 'it-assets'],
  ['candidates', 'recruitment'],
];

const byLength = (entries: ReadonlyArray<readonly [string, string]>) =>
  [...entries].sort((a, b) => b[0].split('/').length - a[0].split('/').length);

function toModulePath(featurePath: string[], modules: ReadonlyArray<readonly [string, string]>): string[] {
  for (const [prefix, module] of byLength(modules)) {
    const parts = prefix.split('/');
    if (parts.every((part, index) => featurePath[index] === part)) return [module, ...featurePath.slice(parts.length)];
  }
  return featurePath;
}

function toFeaturePath(modulePath: string[], modules: ReadonlyArray<readonly [string, string]>): string[] {
  const match = modules.find(([, module]) => module === modulePath[0]);
  return match ? [...match[0].split('/'), ...modulePath.slice(1)] : modulePath;
}

/**
 * Physical object key for a logical upload key. Returns the key unchanged when
 * no prefixes are configured (non-MinIO storage) or the key is not grouped.
 */
export function physicalStorageKey(key: string, prefixes: { privatePrefix: string; publicPrefix: string }): string {
  const [group, ...featurePath] = key.split('/');
  if (group === 'documents' && prefixes.privatePrefix && featurePath.length)
    return `${prefixes.privatePrefix}${toModulePath(featurePath, PRIVATE_MODULES).join('/')}`;
  if (group === 'avatars' && prefixes.publicPrefix && featurePath.length)
    return `${prefixes.publicPrefix}${toModulePath(featurePath, PUBLIC_MODULES).join('/')}`;
  return key;
}

/** Feature path segments used for authorization, for logical, stored and legacy keys. */
export function getStorageScopeSegments(key: string): string[] {
  const segments = key.split('/');
  if (segments[0] === 'avatars' || segments[0] === 'documents') return segments.slice(1);
  if (segments[0] === 'private') return toFeaturePath(segments.slice(1), PRIVATE_MODULES);
  if (segments[0] === 'public') return toFeaturePath(segments.slice(1), PUBLIC_MODULES);
  return segments;
>>>>>>> 12fd3665 (feat: organize s3 storage keys by module into private and public prefixes)
}
