import { randomUUID } from 'node:crypto';
import type { Prisma, it_assets } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';

type Tx = Prisma.TransactionClient;
type Input = Record<string, unknown>;

export class ItAssetService {
  listMine(employeeId?: string) {
    if (!employeeId) return Promise.resolve([]);
    return prisma.it_assets.findMany({
      where: { employee_id: employeeId, deleted_at: null },
      select: {
        id: true, name: true, asset_tag: true, type: true, category: true,
        serial_number: true, condition: true, status: true, site: true,
        branches: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    });
  }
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
  assertAssignmentBranch(assetBranchId: string | null, employeeBranchId: string | null) {
    if (assetBranchId && assetBranchId !== employeeBranchId) {
      throw new ForbiddenError('An asset can only be assigned to an employee in the same branch');
    }
  }
  private normalize(data: Input) {
    return {
      ...data,
      ...(typeof data.purchase_date === 'string' ? { purchase_date: new Date(`${data.purchase_date}T00:00:00.000Z`) } : {}),
    };
  }
  private async employee(tx: Tx, id: string, branchId: string | null) {
    const employee = await tx.employees.findFirst({ where: { id, deleted_at: null } });
    if (!employee) throw new NotFoundError('Employee not found');
    this.assertAssignmentBranch(branchId, employee.branch_id);
    return employee;
  }
  private async event(tx: Tx, asset: it_assets, action: string, actor: string, employeeId = asset.employee_id) {
    const employee = employeeId ? await tx.employees.findFirst({ where: { id: employeeId } }) : null;
    const latest = action === 'Returned' ? await tx.audit_logs.findFirst({
      where: { module: 'it', entity_type: 'it_asset', entity_id: asset.id, action: 'Assigned' },
      orderBy: { created_at: 'desc' },
    }) : null;
    const previous = latest?.metadata as Record<string, unknown> | null;
    const sameAssignment = previous?.employee_id === employeeId;
    return tx.audit_logs.create({ data: {
      module: 'it', entity_type: 'it_asset', entity_id: asset.id, action,
      actor_name: actor, branch_id: asset.branch_id,
      description: `${action}: ${asset.name} (${asset.asset_tag || 'No tag'})`,
      metadata: {
        asset_name: asset.name, asset_tag: asset.asset_tag, employee_id: employeeId,
        employee_name: employee ? `${employee.last_name} ${employee.first_name}` : null,
        department: employee?.department ?? null, condition: asset.condition,
        ...(action === 'Assigned' ? { assignment_id: randomUUID(), assigned_at: new Date().toISOString() } : {}),
        ...(action === 'Returned' ? {
          assignment_id: sameAssignment ? previous?.assignment_id ?? randomUUID() : randomUUID(),
          assigned_at: sameAssignment ? previous?.assigned_at ?? null : null,
        } : {}),
      } as Prisma.InputJsonObject,
    } });
  }
  private async change(tx: Tx, existing: it_assets, data: Input) {
    // Compare the lifecycle state read above so concurrent assignments cannot overwrite each other.
    const result = await tx.it_assets.updateMany({
      where: { id: existing.id, deleted_at: null, employee_id: existing.employee_id, status: existing.status, branch_id: existing.branch_id },
      data: this.normalize(data) as Prisma.it_assetsUncheckedUpdateManyInput,
    });
    if (result.count !== 1) throw new ConflictError('Asset changed. Refresh and try again');
    return tx.it_assets.findUniqueOrThrow({ where: { id: existing.id } });
  }
  async assignByTags(employeeId: string, tags: string[], branchId: string | null, actor: string) {
    const uniqueTags = [...new Set(tags)];
    return prisma.$transaction(async tx => {
      const employee = await this.employee(tx, employeeId, branchId);
      const assets = await tx.it_assets.findMany({ where: {
        asset_tag: { in: uniqueTags }, deleted_at: null,
        ...(employee.branch_id ? { OR: [{ branch_id: employee.branch_id }, { branch_id: null }] } : { branch_id: null }),
      } });
      if (assets.length !== uniqueTags.length || uniqueTags.some(tag => assets.filter(asset => asset.asset_tag === tag).length !== 1)) {
        throw new ConflictError('Some asset tags are missing, ambiguous, or outside the employee branch');
      }
      for (const asset of assets) {
        if (asset.employee_id || asset.status !== 'inventory') throw new ConflictError('Only unassigned inventory assets can be assigned');
        const updated = await this.change(tx, asset, { employee_id: employeeId, status: 'active', branch_id: employee.branch_id });
        await this.event(tx, updated, 'Assigned', actor);
      }
      return { count: assets.length };
    });
  }
  async create(data: Input, actor: string) {
    return prisma.$transaction(async tx => {
      const employeeId = data.employee_id as string | null | undefined;
      const employee = employeeId ? await this.employee(tx, employeeId, data.branch_id as string | null) : null;
      const status = data.status ?? (employeeId ? 'active' : 'inventory');
      if ((employeeId && status !== 'active') || (!employeeId && status === 'active')) throw new ValidationError('Active assets must have an assigned employee');
      const asset = await tx.it_assets.create({ data: this.normalize({ ...data, employee_id: employeeId ?? null, status, asset_tag: (data.asset_tag as string | undefined)?.trim() || `AST-${randomUUID()}`, branch_id: data.branch_id ?? employee?.branch_id ?? null }) as Prisma.it_assetsUncheckedCreateInput });
      await this.event(tx, asset, 'Created', actor);
      if (employeeId) await this.event(tx, asset, 'Assigned', actor);
      return asset;
    });
  }
  async update(id: string, data: Input, actor: string, expectedBranchId: string | null, returnOnly = false, expectedEmployeeId?: string) {
    return prisma.$transaction(async tx => {
      const existing = await tx.it_assets.findFirst({ where: { id, deleted_at: null } });
      if (!existing) throw new NotFoundError('IT asset not found');
      if (existing.branch_id !== expectedBranchId) throw new ConflictError('Asset branch changed. Refresh and try again');
      if (returnOnly && (!existing.employee_id || existing.employee_id !== expectedEmployeeId)) throw new ConflictError('Asset assignment changed. Refresh before returning it');
      const employeeId = (Object.hasOwn(data, 'employee_id') ? data.employee_id : existing.employee_id) as string | null;
      const assigning = Boolean(employeeId && employeeId !== existing.employee_id);
      const returning = Boolean(existing.employee_id && !employeeId);
      if (returning && !returnOnly) throw new ValidationError('Use the return action to return an assigned asset');
      if (assigning && (existing.employee_id || existing.status !== 'inventory')) throw new ConflictError('Return the asset to inventory before assigning it');
      if (existing.employee_id && Object.hasOwn(data, 'branch_id') && data.branch_id !== existing.branch_id) throw new ConflictError('Return the asset before transferring it to another branch');
      let branchId = (Object.hasOwn(data, 'branch_id') ? data.branch_id : existing.branch_id) as string | null;
      if (employeeId) {
        const employee = await this.employee(tx, employeeId, branchId);
        branchId ??= employee.branch_id;
      }
      const status = data.status ?? (assigning ? 'active' : returning ? 'inventory' : existing.status);
      if ((employeeId && status !== 'active') || (!employeeId && status === 'active')) throw new ValidationError('Return assigned assets before changing their status; active assets require an employee');
      const updated = await this.change(tx, existing, { ...data, employee_id: employeeId, branch_id: branchId, status });
      if (returning) await this.event(tx, updated, 'Returned', actor, existing.employee_id);
      else await this.event(tx, updated, assigning ? 'Assigned' : status !== existing.status ? (status === 'maintenance' ? 'Maintenance' : 'Status Change') : 'Updated', actor);
      return updated;
    });
  }
  async returnAsset(id: string, actor: string, expectedBranchId: string | null, expectedEmployeeId: string) {
    return this.update(id, { employee_id: null, status: 'inventory' }, actor, expectedBranchId, true, expectedEmployeeId);
  }
  async remove(id: string, actor: string, expectedBranchId: string | null) {
    return prisma.$transaction(async tx => {
      const existing = await tx.it_assets.findFirst({ where: { id, deleted_at: null } });
      if (!existing) throw new NotFoundError('IT asset not found');
      if (existing.branch_id !== expectedBranchId) throw new ConflictError('Asset branch changed. Refresh and try again');
      if (existing.employee_id) throw new ConflictError('Return the assigned asset before deleting it');
      const updated = await this.change(tx, existing, { deleted_at: new Date(), deleted_by: actor });
      await this.event(tx, updated, 'Deleted', actor);
      return updated;
    });
  }
}
export const itAssetService = new ItAssetService();
