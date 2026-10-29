import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';

const router = Router();
router.use(authenticate);

const idSchema = z.string().uuid();

router.get('/', async (req, res, next) => {
  try {
    const user = req.user;
    const userId = user?.id;
    if (!userId) throw new ForbiddenError('Authenticated user is required');
    const branchId = user.branchId;
    const unread = req.query.unread === 'true';
    const limit = Math.min(Math.max(Number(req.query.limit) || 40, 1), 100);
    const rows = await prisma.notifications.findMany({
      where: {
        ...(unread ? { is_read: false } : {}),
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

export const notificationsRoutes = router;
