import { prisma } from '../../../config/database.js';

/** Earlier versions saved both reviewer voids and requester cancellations as cancelled. */
export async function legacyTimeRequestVoids(ids: string[]) {
  if (!ids.length) return new Set<string>();
  const logs = await prisma.audit_logs.findMany({
    where: {
      module: 'attendance', entity_type: 'time_request', entity_id: { in: ids },
      action: 'updated', description: { startsWith: 'Voided Time Request' },
    },
    select: { entity_id: true },
  });
  return new Set(logs.map(log => log.entity_id));
}
