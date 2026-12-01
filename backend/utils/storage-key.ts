/**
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
  if (segments[0] === 'private') {
    const path = segments.slice(1);
    // This branch previously stored logical groups under private/. Keep those keys readable.
    if (path[0] === 'avatars' || path[0] === 'documents') return path.slice(1);
    return toFeaturePath(path, PRIVATE_MODULES);
  }
  if (segments[0] === 'public') return toFeaturePath(segments.slice(1), PUBLIC_MODULES);
  return segments;
}
