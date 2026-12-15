import { prisma } from '../../../../config/database.js';

export class AnnouncementService {
  async getAccessMetadata(id: string) {
    return prisma.announcements.findFirst({
      where: { id, deleted_at: null },
      select: { id: true, branch_id: true, visible_to: true },
    });
  }

  async listForBranch(branchId: string, canManage: boolean) {
    return prisma.announcements.findMany({
      where: {
        deleted_at: null,
        OR: [{ branch_id: null }, { branch_id: branchId }],
        ...(!canManage ? { visible_to: { in: ['all', 'hq'] } } : {}),
      },
      select: {
        id: true, title: true, content: true, category: true, priority: true,
        author_name: true, author_role: true, pinned: true, visible_to: true,
        published_at: true, urgent_alert_hours: true, view_count: true,
        created_at: true, branch_id: true,
      },
      orderBy: [{ pinned: 'desc' }, { published_at: 'desc' }],
    });
  }

  async getAcknowledgedIds(userId: string) {
    const rows = await prisma.announcement_acknowledgements.findMany({
      where: { user_id: userId },
      select: { announcement_id: true },
    });
    return rows.map((row) => row.announcement_id);
  }

  async getBranchId(id: string) {
    return (await prisma.announcements.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true } }))?.branch_id ?? null;
  }

  async save(payload: Record<string, unknown>, id?: string, userId?: string) {
    return prisma.$transaction(async (tx) => {
      const saved = id
        ? await tx.announcements.update({ where: { id }, data: payload as any })
        : await tx.announcements.create({ data: { ...payload, published_at: new Date(), view_count: 0 } as any });
      if (payload.priority === 'urgent' && userId) {
        await tx.announcement_acknowledgements.upsert({
          where: { announcement_id_user_id: { announcement_id: saved.id, user_id: userId } },
          create: { announcement_id: saved.id, user_id: userId },
          update: { accepted_at: new Date() },
        });
      }
      return saved;
    });
  }

  async remove(id: string, actor: string) {
    return prisma.$transaction(async (tx) => {
      const saved = await tx.announcements.update({ where: { id }, data: { deleted_at: new Date(), deleted_by: actor } });
      await tx.notifications.deleteMany({ where: { source: 'announcements', entity_id: id } });
      return saved;
    });
  }

  async incrementView(announcementId: string) {
    const row = await prisma.announcements.findFirst({ where: { id: announcementId, deleted_at: null }, select: { id: true } });
    if (!row) return null;
    return prisma.announcements.update({ where: { id: announcementId }, data: { view_count: { increment: 1 } }, select: { id: true, view_count: true } });
  }

  async setPinned(announcementId: string, pinned: boolean) {
    return prisma.announcements.update({ where: { id: announcementId }, data: { pinned }, select: { id: true, pinned: true } });
  }

  async getUrgentForUser(userId: string, branchId: string | null | undefined, canManage: boolean) {
    const [announcements, acknowledgements] = await Promise.all([
      prisma.announcements.findMany({
        where: { priority: 'urgent', deleted_at: null, OR: [...(branchId ? [{ branch_id: branchId }] : []), { branch_id: null }], ...(canManage ? {} : { visible_to: { in: ['all', 'hq'] } }) },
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
