import { prisma } from '../../../config/database.js';

function isClientSource(metadata: unknown) {
  return Boolean(metadata && typeof metadata === 'object' && (metadata as Record<string, unknown>).source === 'client');
}

export async function legacyTimeRequestVoids(ids: string[]) {
  if (!ids.length) return new Set<string>();
  const logs = await prisma.audit_logs.findMany({
    where: {
      module: 'attendance', entity_type: 'time_request', entity_id: { in: ids },
      action: 'updated', description: { startsWith: 'Voided Time Request' },
    },
    select: { entity_id: true, metadata: true },
  });
  return new Set(logs.filter(log => !isClientSource(log.metadata)).map(log => log.entity_id));
}
