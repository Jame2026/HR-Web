import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { notificationController } from '../controllers/notification.controller.js';

const router = Router();
router.use(authenticate);

const idSchema = z.string().uuid();

router.post('/', notificationController.create);

router.put('/fcm-token', notificationController.registerFcmToken);

router.get('/', async (req, res, next) => {
  try {
    const query = z.object({
      unread: z.enum(['true', 'false']).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
      entityId: z.string().trim().min(1).max(200).optional(),
      since: z.string().datetime({ offset: true }).optional(),
    }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid notification filters', query.error.flatten());
    const user = req.user;
    const userId = user?.id;
    if (!userId) throw new ForbiddenError('Authenticated user is required');
    const branchId = user.branchId;
    const limit = query.data.limit || 40;
    const rows = await prisma.notifications.findMany({
      where: {
        ...(query.data.unread === 'true' ? { is_read: false } : {}),
        ...(query.data.entityId ? { entity_id: query.data.entityId } : {}),
        ...(query.data.since ? { created_at: { gte: new Date(query.data.since) } } : {}),
        OR: branchId ? [
          { recipient_user_id: null, branch_id: null },
          { recipient_user_id: userId },
          { recipient_user_id: null, branch_id: branchId },
        ] : [
          { recipient_user_id: null, branch_id: null },
          { recipient_user_id: userId },
        ],
      },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new ValidationError('Invalid notification ID');
    const userId = req.user?.id;
    if (!userId) throw new ForbiddenError('Authenticated user is required');
    const notification = await prisma.notifications.findUnique({ where: { id: id.data } });
    if (!notification) throw new NotFoundError('Notification not found');
    if (notification.recipient_user_id && notification.recipient_user_id !== userId) {
      throw new ForbiddenError('Notification is not addressed to this user');
    }
    const updated = await prisma.notifications.update({ where: { id: id.data }, data: { is_read: true } });
    res.json({ success: true, data: updated });
  } catch (error) { next(error); }
});

/** Notifications the caller can see: personal ones, company-wide broadcasts, and their branch's broadcasts. */
function visibleTo(userId: string, branchId?: string) {
  return {
    OR: [
      { recipient_user_id: null, branch_id: null },
      { recipient_user_id: userId },
      ...(branchId ? [{ recipient_user_id: null, branch_id: branchId }] : []),
    ],
  };
}

/** Mark several (ids) or all visible unread notifications as read. */
router.post('/read', async (req, res, next) => {
  try {
    const body = z.object({ ids: z.array(idSchema).max(1000).optional(), all: z.boolean().optional() }).strict().safeParse(req.body);
    if (!body.success || (!body.data.all && !body.data.ids?.length)) throw new ValidationError('Provide ids or all: true');
    const userId = req.user?.id;
    if (!userId) throw new ForbiddenError('Authenticated user is required');
    const { count } = await prisma.notifications.updateMany({
      where: { is_read: false, ...visibleTo(userId, req.user?.branchId), ...(body.data.all ? {} : { id: { in: body.data.ids } }) },
      data: { is_read: true },
    });
    res.json({ success: true, data: { count } });
  } catch (error) { next(error); }
});

/** Delete notifications: your own personal ones; broadcasts need 'notifications' access for that branch. */
router.post('/delete', async (req, res, next) => {
  try {
    const body = z.object({ ids: z.array(idSchema).min(1).max(1000) }).strict().safeParse(req.body);
    if (!body.success) throw new ValidationError('Provide notification ids');
    const userId = req.user?.id;
    if (!userId) throw new ForbiddenError('Authenticated user is required');
    const rows = await prisma.notifications.findMany({ where: { id: { in: body.data.ids } }, select: { id: true, recipient_user_id: true, branch_id: true } });
    const access = await getModuleAccess(req, 'notifications');
    const allowed = (row: { recipient_user_id: string | null; branch_id: string | null }) =>
      row.recipient_user_id === userId
      || (!row.recipient_user_id && (access.global || (access.hasModule && (!access.branchId || row.branch_id === access.branchId))));
    if (rows.some((row) => !allowed(row))) throw new ForbiddenError('You cannot delete some of these notifications');
    const { count } = await prisma.notifications.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
    res.json({ success: true, data: { count } });
  } catch (error) { next(error); }
});

export const notificationsRoutes = router;
