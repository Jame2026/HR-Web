import type { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { ForbiddenError, NotFoundError } from '../../../../utils/http-error.js';

export class ItAssetService {
  async getEmployeeBranchId(employeeId: string) {
    const employee = await prisma.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { branch_id: true } });
    if (!employee) throw new NotFoundError('Employee not found');
    return employee.branch_id;
  }
  async getScope(id: string) {
    const asset = await prisma.it_assets.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true, employee_id: true } });
    if (!asset) throw new NotFoundError('IT asset not found');
    return { branchId: asset.branch_id, employeeId: asset.employee_id };
  }
  async assignByTags(employeeId: string, tags: string[], branchId: string | null) {
    return prisma.it_assets.updateMany({
      where: {
        asset_tag: { in: tags },
        deleted_at: null,
        ...(branchId ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : { branch_id: null }),
      },
      data: { employee_id: employeeId, status: 'active' },
    });
  }
  assertAssignmentBranch(assetBranchId: string | null, employeeBranchId: string | null) {
    if (assetBranchId && assetBranchId !== employeeBranchId) {
      throw new ForbiddenError('An asset can only be assigned to an employee in the same branch');
    }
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
