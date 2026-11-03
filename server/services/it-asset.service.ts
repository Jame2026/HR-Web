import type { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { NotFoundError } from '../utils/http-error.js';

export class ItAssetService {
  async assignByTags(employeeId: string, tags: string[]) {
    return prisma.it_assets.updateMany({ where: { asset_tag: { in: tags }, deleted_at: null }, data: { employee_id: employeeId, status: 'active' } });
  }
  private normalize(data: Record<string, unknown>) {
    return {
      ...data,
      ...(typeof data.purchase_date === 'string' ? { purchase_date: new Date(`${data.purchase_date}T00:00:00.000Z`) } : {}),
    };
  }
  create(data: Record<string, unknown>) {
    return prisma.it_assets.create({ data: this.normalize(data) as Prisma.it_assetsUncheckedCreateInput });
  }
  async update(id: string, data: Record<string, unknown>) {
    const existing = await prisma.it_assets.findFirst({ where: { id, deleted_at: null }, select: { id: true } });
    if (!existing) throw new NotFoundError('IT asset not found');
    return prisma.it_assets.update({ where: { id }, data: this.normalize(data) as Prisma.it_assetsUncheckedUpdateInput });
  }
  async remove(id: string, actor: string) {
    const existing = await prisma.it_assets.findFirst({ where: { id, deleted_at: null }, select: { id: true } });
    if (!existing) throw new NotFoundError('IT asset not found');
    return prisma.it_assets.update({ where: { id }, data: { deleted_at: new Date(), deleted_by: actor } });
  }
}
export const itAssetService = new ItAssetService();
