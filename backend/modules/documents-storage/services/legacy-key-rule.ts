import { getStorageScopeSegments } from '../../../utils/storage-key.js';

export type LegacyKeyRule = 'guarded' | 'open' | 'never' | string[];

export interface LegacyKeyInput {
  key: string;
  action: 'read' | 'write';
  openPrefixes?: string[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hasUuid = (segment: string | undefined) => UUID.test(segment ?? '');

function isGuarded([area, owner]: string[]): boolean {
  if (area === 'outside-work' || area === 'contracts') return true;
  return ['candidates', 'resumes', 'employees', 'onboarding-documents'].includes(area) && hasUuid(owner);
}

function modulesFor(key: string, [area, group]: string[]): string[] {
  if (/^(private\/)?(documents|company-docs)\//.test(key) || area === 'company-documents') return ['documents'];
  if (area === 'assets') return ['it-management', 'assets'];
  if (area === 'disciplinary') return ['disciplinary'];
  if (area === 'employees' && group === 'nssf') return ['employees'];
  if (area === 'employees' && group === 'exits') return ['exit'];
  if (area === 'candidates' || area === 'resumes') return ['hire'];
  if (area === 'time-requests') return ['time-requests'];
  return [];
}

export function legacyKeyRule({ key, action, openPrefixes = [] }: LegacyKeyInput): LegacyKeyRule {
  if (key.startsWith('database-backups/')) return 'never';
  const segments = getStorageScopeSegments(key);
  if (isGuarded(segments)) return 'guarded';
  const isOpen = ['public/', ...openPrefixes].some((prefix) => prefix && key.startsWith(prefix)) || segments[0] === 'avatars';
  if (isOpen && action === 'read') return 'open';
  // Avatar deletes have their own owner check.
  if (segments[0] === 'avatars') return 'guarded';
  return modulesFor(key, segments);
}
