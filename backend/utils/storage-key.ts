import { ValidationError } from './http-error.js';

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

/** The only bucket root folders uploads may be written to. */
export const UPLOAD_ROOT_FOLDERS = ['private', 'public'] as const;

/**
 * Final gate for every upload: the stored key must sit inside private/ or public/,
 * with a file name and no empty, "." or ".." segments that could resolve elsewhere.
 */
export function assertUploadRootKey(key: string): void {
  const [root, ...rest] = key.split('/');
  const valid = (UPLOAD_ROOT_FOLDERS as readonly string[]).includes(root) &&
    rest.length > 0 && rest.every((segment) => segment !== '' && segment !== '.' && segment !== '..');
  if (!valid) throw new ValidationError('Uploads may only be stored in the private/ or public/ folder');
}

/** Every upload lands under the private/ or public/ root folder; nothing is written at the bucket root. */
export function physicalStorageKey(key: string, prefixes: { privatePrefix: string; publicPrefix: string }): string {
  const [group, ...featurePath] = key.split('/');
  if (!featurePath.some(Boolean)) throw new ValidationError('Upload key must include a folder and file name');
  let stored: string;
  if (group === 'documents')
    stored = `${prefixes.privatePrefix || 'private/'}${toModulePath(featurePath, PRIVATE_MODULES).join('/')}`;
  else if (group === 'avatars')
    stored = `${prefixes.publicPrefix || 'public/'}${toModulePath(featurePath, PUBLIC_MODULES).join('/')}`;
  else throw new ValidationError('Uploads must be stored under documents/ or avatars/');
  assertUploadRootKey(stored);
  return stored;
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

const DOWNLOAD_ONLY_EXTENSIONS = new Set([
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'zip', 'rar', '7z', 'tar', 'gz',
]);

function contentDispositionHeader(disposition: 'inline' | 'attachment', fileName: string): string {
  const asciiName = fileName.replace(/[^\x20-\x7E]|["\\;]/g, '_') || 'download';
  const encodedName = encodeURIComponent(fileName).replace(/['()*]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`;
}

/** Response headers for presigned download URLs so PDFs preview inline and Office/archive docs download cleanly. */
export function storageDownloadParams(key: string): { ResponseContentType?: string; ResponseContentDisposition?: string } {
  const segment = key.split('/').pop() || 'download';
  const cleanName = segment.replace(/^[0-9a-f]{32}_/i, '') || segment;
  const ext = cleanName.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') {
    return {
      ResponseContentType: 'application/pdf',
      ResponseContentDisposition: contentDispositionHeader('inline', cleanName),
    };
  }
  if (DOWNLOAD_ONLY_EXTENSIONS.has(ext)) {
    return {
      ResponseContentDisposition: contentDispositionHeader('attachment', cleanName),
    };
  }
  return {};
}
