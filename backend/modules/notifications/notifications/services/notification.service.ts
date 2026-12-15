import { prisma } from '../../../../config/database.js';
import type { ModuleAccess } from '../../../../services/module-access-policy.js';
import { ForbiddenError, NotFoundError } from '../../../../utils/http-error.js';

export interface CreateNotificationInput {
  title: string; message?: string; type: string; source: string; entity_id?: string | null;
  recipient_user_id?: string | null; branch_id?: string | null;
}

type BroadcastRow = { recipient_user_id: string | null; branch_id: string | null };

export function canManageBroadcast(access: ModuleAccess, row: BroadcastRow) {
  return !row.recipient_user_id && (access.global || (access.hasModule && (!access.branchId || row.branch_id === access.branchId)));
}

function managedBroadcastScope(access: ModuleAccess, branchId: string | null | undefined) {
  if (access.global || (access.hasModule && !access.branchId)) {
    return [{ recipient_user_id: null, branch_id: null }, ...(branchId ? [{ recipient_user_id: null, branch_id: branchId }] : [])];
  }
  return access.hasModule && access.branchId ? [{ recipient_user_id: null, branch_id: access.branchId }] : [];
}

export class NotificationService {
  async list(userId: string, branchId: string | null | undefined, filters: { unread?: boolean; entityId?: string; since?: Date; limit: number }) {
    return prisma.notifications.findMany({
      where: {
        ...(filters.unread ? { is_read: false } : {}),
        ...(filters.entityId ? { entity_id: filters.entityId } : {}),
        ...(filters.since ? { created_at: { gte: filters.since } } : {}),
        OR: branchId ? [
          { recipient_user_id: null, branch_id: null }, { recipient_user_id: userId }, { recipient_user_id: null, branch_id: branchId },
        ] : [{ recipient_user_id: null, branch_id: null }, { recipient_user_id: userId }],
      },
      orderBy: { created_at: 'desc' }, take: filters.limit,
    });
  }

  async markRead(id: string, userId: string, branchId: string | null | undefined, access: ModuleAccess) {
    const notification = await prisma.notifications.findUnique({ where: { id } });
    if (!notification) throw new NotFoundError('Notification not found');
    if (notification.recipient_user_id) {
      if (notification.recipient_user_id !== userId) throw new ForbiddenError('Notification is not addressed to this user');
      return prisma.notifications.update({ where: { id }, data: { is_read: true } });
    }
    const visible = access.global || !notification.branch_id || notification.branch_id === branchId;
    if (!visible) throw new NotFoundError('Notification not found');
    if (!canManageBroadcast(access, notification)) return { ...notification, is_read: true };
    return prisma.notifications.update({ where: { id }, data: { is_read: true } });
  }

  markVisibleRead(userId: string, branchId: string | null | undefined, access: ModuleAccess, ids?: string[], all?: boolean) {
    return prisma.notifications.updateMany({
      where: {
        is_read: false,
        OR: [{ recipient_user_id: userId }, ...managedBroadcastScope(access, branchId)],
        ...(all ? {} : { id: { in: ids } }),
      },
      data: { is_read: true },
    });
  }

  async deleteNotifications(ids: string[], userId: string, access: ModuleAccess) {
    const rows = await prisma.notifications.findMany({ where: { id: { in: ids } }, select: { id: true, recipient_user_id: true, branch_id: true } });
    const allowed = (row: BroadcastRow) => row.recipient_user_id === userId || canManageBroadcast(access, row);
    if (rows.some((row) => !allowed(row))) throw new ForbiddenError('You cannot delete some of these notifications');
    return prisma.notifications.deleteMany({ where: { id: { in: rows.map((row) => row.id) } } });
  }

  async create(input: CreateNotificationInput) {
    try { return await prisma.notifications.create({ data: input }); }
    catch (error) {
      if (input.source === 'system') throw error;
      return prisma.notifications.create({ data: { ...input, source: 'system', type: 'info' } });
    }
  }

  async registerFcmToken(userId: string, token: string, deviceType: string) {
    return prisma.fcm_tokens.upsert({
      where: { user_id_token: { user_id: userId, token } },
      create: { user_id: userId, token, device_type: deviceType },
      update: { device_type: deviceType },
      select: { id: true },
    });
  }
}

export const notificationService = new NotificationService();
