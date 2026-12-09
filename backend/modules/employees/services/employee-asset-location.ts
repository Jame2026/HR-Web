import type { Prisma, PrismaClient } from '@prisma/client';
import { getCambodiaDateStr } from '../../../utils/time.js';

type TransferEvent = {
  id: string;
  entity_id: string | null;
  action: string;
  created_at: Date;
  metadata: Prisma.JsonValue;
};
type Location = { branches?: { name: string } | null; site?: string | null };

/** Project the location effective today without changing asset custody or stored inventory. */
export function employeeAssetLocations(events: TransferEvent[], revisions: TransferEvent[], today: string) {
  const locations = new Map<string, Location>();
  const transfers = events.flatMap(event => {
    let metadata = { ...(event.metadata as Record<string, unknown> | null) };
    let revision = event.id;
    let deleted = false;
    const seen = new Set<string>();
    while (!seen.has(revision)) {
      seen.add(revision);
      const change = revisions.find(item => item.entity_id === event.id &&
        (item.metadata as Record<string, unknown> | null)?.previous_revision === revision);
      if (!change) break;
      metadata = { ...metadata, ...(change.metadata as Record<string, unknown> | null) };
      revision = change.id;
      deleted = change.action === 'Record Deleted';
    }
    if (deleted || !event.entity_id || !metadata.status_type) return [];
    const date = typeof metadata.effective_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(metadata.effective_date)
      ? metadata.effective_date : getCambodiaDateStr(event.created_at);
    return [{ assetId: event.entity_id, date, metadata, createdAt: event.created_at, id: event.id }];
  }).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));

  for (const assetId of new Set(transfers.map(event => event.assetId))) {
    const history = transfers.filter(event => event.assetId === assetId);
    const upcoming = history.find(event => event.date > today);
    // Ordinary inventory stays authoritative when there are no future transfers.
    if (!upcoming) continue;
    const effective = history.filter(event => event.date <= today).at(-1);
    const metadata = effective?.metadata ?? upcoming.metadata;
    const side = effective ? 'to' : 'from';
    const location: Location = {};
    const branchKey = `${side}_branch_name`;
    const siteKey = `${side}_site`;
    if (Object.hasOwn(metadata, branchKey))
      location.branches = typeof metadata[branchKey] === 'string' ? { name: metadata[branchKey] } : null;
    if (Object.hasOwn(metadata, siteKey))
      location.site = typeof metadata[siteKey] === 'string' ? metadata[siteKey] : null;
    locations.set(assetId, location);
  }
  return locations;
}

export async function loadEmployeeAssetLocations(db: Pick<PrismaClient, 'audit_logs'>, assetIds: string[]) {
  if (!assetIds.length) return new Map<string, Location>();
  const select = { id: true, entity_id: true, action: true, created_at: true, metadata: true } as const;
  const events = await db.audit_logs.findMany({
    where: { module: 'it', entity_type: 'it_asset', entity_id: { in: assetIds }, action: 'Status Change' },
    select,
  });
  if (!events.length) return new Map<string, Location>();
  const revisions = await db.audit_logs.findMany({
    where: { module: 'it', entity_type: 'it_asset_record', entity_id: { in: events.map(event => event.id) },
      action: { in: ['Record Updated', 'Record Deleted'] } },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }], select,
  });
  return employeeAssetLocations(events, revisions, getCambodiaDateStr());
}
