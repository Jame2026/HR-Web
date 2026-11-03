import { prisma } from '../config/database.js';

export class AnnouncementService {
  async getUrgentForUser(userId: string, branchId?: string | null) {
    const [announcements, acknowledgements] = await Promise.all([
      prisma.announcements.findMany({
        where: { priority: 'urgent', deleted_at: null, OR: [...(branchId ? [{ branch_id: branchId }] : []), { branch_id: null }] },
        orderBy: { published_at: 'desc' },
        select: { id: true, title: true, content: true, category: true, published_at: true, urgent_alert_hours: true, author_name: true },
      }),
      prisma.announcement_acknowledgements.findMany({ where: { user_id: userId }, select: { announcement_id: true } }),
    ]);
    return { announcements, acceptedIds: acknowledgements.map((row) => row.announcement_id) };
  }

  async acknowledge(announcementId: string, userId: string) {
    return prisma.announcement_acknowledgements.upsert({
      where: { announcement_id_user_id: { announcement_id: announcementId, user_id: userId } },
      create: { announcement_id: announcementId, user_id: userId },
      update: { accepted_at: new Date() },
    });
  }
}

export const announcementService = new AnnouncementService();
