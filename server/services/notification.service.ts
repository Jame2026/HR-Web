import { prisma } from '../config/database.js';

export interface CreateNotificationInput {
  title: string; message?: string; type: string; source: string; entity_id?: string | null;
  recipient_user_id?: string | null; branch_id?: string | null;
}

export class NotificationService {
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
