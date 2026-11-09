import { prisma } from '../../../config/database.js';
import { CATEGORY_TO_STAGE, DOC_TO_TASK, ONBOARDING_DOCUMENT_TEMPLATES, STAGE_DEFAULT_DUE_DAYS } from './onboarding-templates.js';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';

const allowedNames = new Set(Object.values(ONBOARDING_DOCUMENT_TEMPLATES).flat());
const categoryByStage: Record<string, string> = { document: 'documents', it_setup: 'it_setup', training: 'training', complete: 'general' };

export async function getOnboardingRequirements(requestId: string) {
  const request = await prisma.onboarding_requests.findFirst({ where: { id: requestId, deleted_at: null }, select: { id: true } });
  if (!request) throw new NotFoundError('Onboarding request not found');
  return prisma.onboarding_documents.findMany({
    where: { onboarding_request_id: requestId, deleted_at: null },
    select: { id: true, document_name: true },
    orderBy: { created_at: 'asc' },
  });
}

export async function saveOnboardingRequirements(requestId: string, selectedNames: string[], deletedBy: string) {
  const invalid = selectedNames.filter((name) => !allowedNames.has(name));
  if (invalid.length) throw new ValidationError('Unknown onboarding document requirement', { names: invalid });
  const selected = new Set(selectedNames);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const request = await tx.onboarding_requests.findFirst({
      where: { id: requestId, deleted_at: null },
      select: { id: true, employee_id: true },
    });
    if (!request) throw new NotFoundError('Onboarding request not found');

    const currentDocs = await tx.onboarding_documents.findMany({
      where: { onboarding_request_id: requestId, deleted_at: null },
      select: { id: true, document_name: true },
    });
    const currentNames = new Set(currentDocs.map((doc) => doc.document_name));
    const toRemove = currentDocs.filter((doc) => !selected.has(doc.document_name));
    if (toRemove.length) {
      await tx.onboarding_documents.updateMany({
        where: { id: { in: toRemove.map((doc) => doc.id) } },
        data: { deleted_at: now, deleted_by: deletedBy },
      });
      const taskNames = toRemove.map((doc) => DOC_TO_TASK[doc.document_name] || doc.document_name);
      await tx.onboarding_checklist_tasks.updateMany({
        where: { onboarding_request_id: requestId, task_name: { in: taskNames }, deleted_at: null },
        data: { deleted_at: now, deleted_by: deletedBy },
      });
    }

    const toAdd = Object.entries(ONBOARDING_DOCUMENT_TEMPLATES).flatMap(([stage, names]) =>
      names.filter((name) => selected.has(name) && !currentNames.has(name)).map((name) => ({ name, stage })),
    );
    for (const { name, stage } of toAdd) {
      const dueDays = STAGE_DEFAULT_DUE_DAYS[stage] ?? 7;
      const dueDate = new Date(now);
      dueDate.setDate(dueDate.getDate() + dueDays);
      await tx.onboarding_documents.create({
        data: {
          onboarding_request_id: requestId,
          employee_id: request.employee_id,
          document_name: name,
          stage,
          status: 'pending',
          due_date: dueDate,
        },
      });

      const category = categoryByStage[stage] || 'documents';
      const taskDue = new Date(now);
      taskDue.setDate(taskDue.getDate() + (STAGE_DEFAULT_DUE_DAYS[CATEGORY_TO_STAGE[category] || 'documents'] ?? 7));
      await tx.onboarding_checklist_tasks.create({
        data: {
          onboarding_request_id: requestId,
          task_name: DOC_TO_TASK[name] || name,
          category,
          priority: 'medium',
          completed: false,
          due_date: new Date(taskDue.toISOString().slice(0, 10)),
        },
      });
    }
    return { updated: true, added: toAdd.length, removed: toRemove.length };
  });
}
