import { prisma } from '../../../config/database.js';
import { logger } from '../../../config/logger.js';
import { getCambodiaDateStr } from '../../../utils/time.js';
import { movementMutationService } from './movement-mutation.service.js';

export async function applyDueMovements(now = new Date()) {
  const due = await prisma.employee_movements.findMany({ where: {
    deleted_at: null, application_status: 'pending', effective_date: { lte: new Date(`${getCambodiaDateStr(now)}T00:00:00Z`) },
  }, orderBy: [{ effective_date: 'asc' }, { created_at: 'asc' }, { id: 'asc' }], take: 100, select: { id: true } });
  for (const row of due) await movementMutationService.applyScheduled(row.id, now);
}

export function startMovementApplicationWorker() {
  let running: Promise<void> | undefined;
  let stopped = false;
  const run = () => {
    if (running || stopped) return;
    running = applyDueMovements().catch(() => {
      logger.error('[Employee movements] Scheduled application failed; pending work will be retried');
    }).finally(() => { running = undefined; });
  };
  const timer = setInterval(run, 60_000);
  run();
  return async () => {
    stopped = true;
    clearInterval(timer);
    await running;
  };
}
