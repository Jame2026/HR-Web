import { ValidationError } from './http-error.js';

/**
 * Storage layout: every file sits in private/ or public/, filed by who it belongs to.
 *
 *   private/employees/<employee code>/<topic>/<date>_<name>
 *   private/candidates/<candidate code>/<date>_<name>
 *   private/assets/<asset tag>/<topic>/<date>_<name>
 *   private/company/documents/<date>_<name>
 *   public/photos/<employees|assets|meeting-rooms>/<code>.<ext>
 *   public/logos/<branch>.<ext>
 *
 * Records that do not exist yet (a new employee form, a purchase request) use the
 * owner folder "pending".
 */

export const PENDING_OWNER = 'pending';

export type OwnerKind = 'employee' | 'candidate' | 'asset' | 'company' | 'employee-photo' | 'asset-photo' | 'meeting-room-photo' | 'logo';

export interface UploadPurpose {
  owner: OwnerKind;
  /** Sub-folder inside the owner's folder (employees and assets only). */
  topic?: string;
  /** Owner is the signed-in employee when the request names no owner. */
  selfDefault?: boolean;
  imageOnly?: boolean;
}

export const UPLOAD_PURPOSES = {
  'employee-profile': { owner: 'employee', topic: 'profile' },
  'employee-training': { owner: 'employee', topic: 'training' },
  onboarding: { owner: 'employee', topic: 'profile' },
  leave: { owner: 'employee', topic: 'leave', selfDefault: true },
  attendance: { owner: 'employee', topic: 'attendance', selfDefault: true },
  'working-outside': { owner: 'employee', topic: 'working-outside', selfDefault: true },
  mission: { owner: 'employee', topic: 'missions', selfDefault: true },
  warning: { owner: 'employee', topic: 'warnings' },
  complaint: { owner: 'employee', topic: 'complaints', selfDefault: true },
  exit: { owner: 'employee', topic: 'exit' },
  candidate: { owner: 'candidate' },
  'asset-document': { owner: 'asset', topic: 'documents' },
  'asset-movement': { owner: 'asset', topic: 'movements' },
  'asset-assignment': { owner: 'asset', topic: 'assignments' },
  'asset-repair': { owner: 'asset', topic: 'repairs' },
  'asset-purchase': { owner: 'asset', topic: 'purchases' },
  'company-document': { owner: 'company' },
  'employee-photo': { owner: 'employee-photo', selfDefault: true, imageOnly: true },
  'asset-photo': { owner: 'asset-photo', imageOnly: true },
  'meeting-room-photo': { owner: 'meeting-room-photo', imageOnly: true },
  logo: { owner: 'logo', imageOnly: true },
} as const satisfies Record<string, UploadPurpose>;

export type UploadPurposeName = keyof typeof UPLOAD_PURPOSES;
export const UPLOAD_PURPOSE_NAMES = Object.keys(UPLOAD_PURPOSES) as [UploadPurposeName, ...UploadPurposeName[]];

/** Modules that may see each employee topic; the employee themself always may. */
export const EMPLOYEE_TOPIC_MODULES: Record<string, { modules: string[]; selfWrite: boolean }> = {
  profile: { modules: ['employees', 'onboarding'], selfWrite: true },
  training: { modules: ['employees', 'training'], selfWrite: true },
  leave: { modules: ['leave'], selfWrite: true },
  attendance: { modules: ['attendance'], selfWrite: true },
  'working-outside': { modules: ['working-outside'], selfWrite: true },
  missions: { modules: ['missions'], selfWrite: true },
  warnings: { modules: ['disciplinary'], selfWrite: false },
  complaints: { modules: ['complaints'], selfWrite: true },
  exit: { modules: ['exit'], selfWrite: true },
};

/** Anyone may attach files to these asset requests; other asset topics need asset management. */
export const ASSET_REQUEST_TOPICS = new Set(['repairs', 'purchases']);
const ASSET_TOPICS = new Set(['documents', 'movements', 'assignments', 'repairs', 'purchases']);

const PHOTO_FOLDERS: Partial<Record<OwnerKind, string>> = {
  'employee-photo': 'employees',
  'asset-photo': 'assets',
  'meeting-room-photo': 'meeting-rooms',
};

const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export const isUuid = (value: string | undefined): value is string => Boolean(value && UUID.test(value));

/** A record code usable as a folder name, or null when it must fall back to the record ID. */
export function folderSafeCode(code: string | null | undefined): string | null {
  const value = code?.trim();
  if (!value || !SAFE_SEGMENT.test(value) || value.toLowerCase() === PENDING_OWNER || isUuid(value)) return null;
  return value;
}

/** Lowercase, dash-separated words for names such as branches and meeting rooms. */
export function slugify(value: string | null | undefined): string {
  return (value ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

/** Splits a file name into a readable base and a lowercase extension. */
export function cleanFileName(fileName: string): { base: string; ext: string } {
  const name = fileName.split(/[\\/]/).pop() ?? '';
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) : '';
  const base = slugify(dot > 0 ? name.slice(0, dot) : name) || 'file';
  return { base, ext };
}

/** Today's date in Cambodia time, as YYYY-MM-DD. */
export function storageDate(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Dated file name, e.g. 2026-12-15_doctor-note.pdf; copy > 1 adds -2, -3 ... */
export function datedFileName(fileName: string, copy = 1, now = new Date()): string {
  const { base, ext } = cleanFileName(fileName);
  return `${storageDate(now)}_${base}${copy > 1 ? `-${copy}` : ''}${ext ? `.${ext}` : ''}`;
}

/** Builds the folder a purpose's files go in, for an owner folder name. */
export function purposeFolder(purpose: UploadPurposeName, owner: string): string {
  const rule: UploadPurpose = UPLOAD_PURPOSES[purpose];
  if (owner !== PENDING_OWNER && !SAFE_SEGMENT.test(owner)) throw new ValidationError('Invalid storage owner');
  switch (rule.owner) {
    case 'employee': return `private/employees/${owner}/${rule.topic}`;
    case 'candidate': return `private/candidates/${owner}`;
    case 'asset': return `private/assets/${owner}/${rule.topic}`;
    case 'company': return 'private/company/documents';
    case 'logo': return owner === PENDING_OWNER ? 'public/logos/pending' : 'public/logos';
    default: {
      const folder = `public/photos/${PHOTO_FOLDERS[rule.owner]}`;
      return owner === PENDING_OWNER ? `${folder}/pending` : folder;
    }
  }
}

/** Photos and logos of a saved record get one fixed name per record; everything else is dated. */
export function isFixedNamePurpose(purpose: UploadPurposeName, owner: string): boolean {
  const kind = UPLOAD_PURPOSES[purpose].owner;
  return owner !== PENDING_OWNER && (kind === 'logo' || kind in PHOTO_FOLDERS);
}

export type ParsedLayoutKey =
  | { kind: 'employee'; owner: string; topic: string }
  | { kind: 'candidate'; owner: string }
  | { kind: 'asset'; owner: string; topic: string }
  | { kind: 'company' }
  | { kind: 'photo'; folder: 'employees' | 'assets' | 'meeting-rooms'; owner: string }
  | { kind: 'logo'; owner: string };

/**
 * Recognizes keys in the new layout. Returns null for anything else (older files),
 * which keep their previous access rules.
 */
export function parseLayoutKey(key: string): ParsedLayoutKey | null {
  const parts = key.split('/');
  if (parts.some((part) => part === '' || part === '.' || part === '..')) return null;
  const [root, area, owner, topic] = parts;
  if (root === 'private') {
    if (area === 'employees' && parts.length === 5 && topic in EMPLOYEE_TOPIC_MODULES) return { kind: 'employee', owner, topic };
    if (area === 'candidates' && parts.length === 4) return { kind: 'candidate', owner };
    if (area === 'assets' && parts.length === 5 && ASSET_TOPICS.has(topic)) return { kind: 'asset', owner, topic };
    if (area === 'company' && owner === 'documents' && parts.length === 4) return { kind: 'company' };
    return null;
  }
  if (root === 'public') {
    if (area === 'photos' && (owner === 'employees' || owner === 'assets' || owner === 'meeting-rooms')) {
      if (parts.length === 4) return { kind: 'photo', folder: owner, owner: topic.replace(/\.[^.]*$/, '') };
      if (parts.length === 5 && topic === PENDING_OWNER) return { kind: 'photo', folder: owner, owner: PENDING_OWNER };
    }
    if (area === 'logos') {
      if (parts.length === 3) return { kind: 'logo', owner: owner.replace(/\.[^.]*$/, '') };
      if (parts.length === 4 && owner === PENDING_OWNER) return { kind: 'logo', owner: PENDING_OWNER };
    }
  }
  return null;
}
