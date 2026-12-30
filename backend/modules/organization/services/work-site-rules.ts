/** Checks every clock location write must pass, whatever the browser sent. */
import type { Prisma } from '@prisma/client';
import { ConflictError, ValidationError } from '../../../utils/http-error.js';

export const CLOCK_IN_TYPES = ['face', 'fingerprint', 'phone'] as const;
export const MIN_RADIUS = 20;
export const MAX_RADIUS = 1000;

interface SiteValues {
  name?: string | null;
  clock_in_type?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  geofence_radius_m?: number | null;
}

const missing = (value: unknown) => value === null || value === undefined;

/** `current` is the saved row when editing; only what the request changes is re-validated. */
export function assertSiteValues(input: SiteValues, current: SiteValues | null = null) {
  const merged = { ...current, ...Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)) } as SiteValues;
  const touchesPosition = !current || input.latitude !== undefined || input.longitude !== undefined || input.clock_in_type !== undefined;
  if (touchesPosition) {
    if (missing(merged.latitude) !== missing(merged.longitude)) throw new ValidationError('Fill in latitude and longitude together, or leave both empty.');
    if (merged.clock_in_type === 'phone' && missing(merged.latitude)) throw new ValidationError('Phone clock-in needs a GPS position.');
  }
  const radius = input.geofence_radius_m;
  if (!missing(radius) && radius !== current?.geofence_radius_m && (radius! < MIN_RADIUS || radius! > MAX_RADIUS)) {
    throw new ValidationError(`Radius must be between ${MIN_RADIUS} and ${MAX_RADIUS} metres.`);
  }
}

export async function assertUniqueSiteName(tx: Prisma.TransactionClient, branchId: string, name: string, excludeId?: string) {
  const clash = await tx.work_locations.findFirst({
    where: { branch_id: branchId, deleted_at: null, name: { equals: name.trim(), mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true },
  });
  if (clash) throw new ConflictError('This BU already has a location with this name.');
}

const AUDITED = ['name', 'status', 'clock_in_type', 'site_type', 'address', 'city', 'latitude', 'longitude', 'geofence_radius_m'] as const;

/** Old and new values of the fields that changed, for the activity log. */
export function siteChanges(before: Record<string, unknown> | null, after: Record<string, unknown>) {
  return AUDITED.filter((field) => (before?.[field] ?? null) !== (after[field] ?? null))
    .map((field) => ({ field, from: (before?.[field] ?? null) as string | number | null, to: (after[field] ?? null) as string | number | null }));
}
