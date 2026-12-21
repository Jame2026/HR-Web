import type { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { getRequestAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

const hrReviewerSettingKey = 'time_request_hr_reviewer_ids';
const reviewerIdsSchema = z.array(z.uuid()).max(50);

async function requireApprovalSettingsAccess(req: Parameters<typeof getRequestAccess>[0]) {
  const access = await getRequestAccess(req, 'attendance');
  if (!access.global || !access.isSuperAdmin) throw new ForbiddenError('Only global Super Admins can manage Time Request approval settings');
}

async function loadTimeRequestHrReviewers() {
  const setting = await prisma.system_settings.findUnique({ where: { key: hrReviewerSettingKey }, select: { value: true } });
  let parsed: unknown;
  try {
    parsed = JSON.parse(setting?.value ?? '[]');
  } catch {
    return [];
  }
  const result = reviewerIdsSchema.safeParse(parsed);
  return result.success ? [...new Set(result.data)] : [];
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
      res.set('Cache-Control', 'private, no-store');
      return res.json({ success: true, data: JSON.stringify(await loadTimeRequestHrReviewers()) });
    } catch (error) { next(error); }
  });

  router.put('/hr-reviewers', async (req, res, next) => {
    try {
      await requireApprovalSettingsAccess(req);
      const input = z.object({ ids: reviewerIdsSchema }).strict().safeParse(req.body);
      if (!input.success) throw new ValidationError('Select valid HR reviewers');
      const ids = [...new Set(input.data.ids)];
      const value = JSON.stringify(ids);
      await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended('request_record_access', 0))`;
        if (ids.length) {
          const available = await tx.employees.count({ where: { id: { in: ids }, deleted_at: null } });
          if (available !== ids.length) throw new ValidationError('One or more HR reviewers are unavailable');
        }
        await tx.system_settings.upsert({
          where: { key: hrReviewerSettingKey },
          create: { key: hrReviewerSettingKey, value, type: 'json' },
          update: { value, updated_at: new Date() },
        });
        await tx.audit_logs.create({
          data: {
            module: 'settings',
            action: 'updated',
            entity_type: 'request_access',
            entity_id: null,
            actor_name: req.user?.email || 'Unknown',
            actor_role: req.user?.role || 'Admin',
            description: 'Time Request HR reviewers updated',
            metadata: { actorId: req.user?.id ?? null, key: hrReviewerSettingKey, count: ids.length },
          },
        });
      }, { maxWait: 2000, timeout: 5000 });
      return res.json({ success: true, data: value });
    } catch (error) { next(error); }
  });
}
