import type { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { getRequestAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

const hrReviewerSettingKey = 'time_request_hr_reviewer_ids';
const reviewerIdsSchema = z.array(z.uuid()).max(50);

async function requireApprovalSettingsAccess(req: Parameters<typeof getRequestAccess>[0]) {
  const access = await getRequestAccess(req, 'attendance');
  if (!access.global || !access.isSuperAdmin) throw new ForbiddenError('Only global Super Admins can manage Time Request approval settings');
}

async function loadTimeRequestHrReviewers() {
  const setting = await prisma.system_settings.findUnique({ where: { key: hrReviewerSettingKey }, select: { value: true } });
  const ids = reviewerIdsSchema.parse(JSON.parse(setting?.value ?? '[]'));
  return [...new Set(ids)];
}

export async function notifyTimeRequestHrReviewers(request: { id: string; date: Date; branch_id: string | null }, outcome: string, actorUserId?: string) {
  try {
    const ids = await loadTimeRequestHrReviewers();
    if (!ids.length) return;
    const employees = await prisma.employees.findMany({
      where: { id: { in: ids }, deleted_at: null },
      select: { id: true, email: true },
    });
    const emails = employees.flatMap(employee => employee.email ? [employee.email] : []);
    const assignments = await prisma.user_role_assignments.findMany({
      where: {
        deleted_at: null, user_id: { not: null },
        OR: [
          { user_id: { in: employees.map(employee => employee.id) } },
          { email: { in: emails, mode: 'insensitive' } },
        ],
      },
      select: { user_id: true },
    });
    const recipients = [...new Set(assignments.flatMap(({ user_id }) => user_id && user_id !== actorUserId ? [user_id] : []))];
    if (!recipients.length) return;
    await prisma.notifications.createMany({
      data: recipients.map(recipient => ({
        recipient_user_id: recipient, title: 'Time Request (CC)', type: 'info', source: 'attendance',
        message: `The Time Request for ${request.date.toISOString().slice(0, 10)} was ${outcome}.`,
        entity_id: request.id, branch_id: request.branch_id,
      })),
    });
  } catch {
    return;
  }
}

export function registerHrReviewerRoutes(router: Router) {
  router.get('/hr-reviewers', async (req, res, next) => {
    try {
      await requireApprovalSettingsAccess(req);
      return res.json({ success: true, data: JSON.stringify(await loadTimeRequestHrReviewers()) });
    } catch (error) { next(error); }
  });

  router.put('/hr-reviewers', async (req, res, next) => {
    try {
      await requireApprovalSettingsAccess(req);
      const input = z.object({ ids: reviewerIdsSchema }).safeParse(req.body);
      if (!input.success) throw new ValidationError('Select valid HR reviewers');
      const ids = [...new Set(input.data.ids)];
      if (ids.length) {
        const available = await prisma.employees.count({ where: { id: { in: ids }, deleted_at: null } });
        if (available !== ids.length) throw new ValidationError('One or more HR reviewers are unavailable');
      }
      const value = JSON.stringify(ids);
      await prisma.system_settings.upsert({
        where: { key: hrReviewerSettingKey },
        create: { key: hrReviewerSettingKey, value, type: 'json' },
        update: { value, updated_at: new Date() },
      });
      return res.json({ success: true, data: value });
    } catch (error) { next(error); }
  });
}
