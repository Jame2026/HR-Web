import { getLeaveTypes, deleteLeaveType, getLeaveApprovalFlows, upsertLeaveApprovalFlow, getLeaveApprovalGroups, upsertLeaveApprovalGroup, deleteLeaveApprovalGroup } from './reference-leave.service.js';
import { getDepartments, getDivisions, getBranches, getWorkLocations, getWorkLocationScope, createWorkLocation, updateWorkLocation, setDefaultWorkLocation, deleteWorkLocation } from './reference-locations.service.js';
import { updateBranchProfile, saveBranchWorkingHours, updateScheduleSettings, getWorkScheduleSettings } from './reference-schedule.service.js';
import { prisma } from '../../../../config/database.js';
import { cacheService } from '../../../../services/cache.service.js';
import { Prisma } from '@prisma/client';

export class ReferenceDataService {
  async listPositions() {
    return prisma.positions.findMany({ where: { deleted_at: null }, select: { id: true, name: true, tax_position: true, status: true, branch_id: true, sort_order: true }, orderBy: [{ sort_order: 'asc' }, { name: 'asc' }] });
  }
  async listEmployeeTypes() {
    return prisma.employee_types.findMany({ where: { deleted_at: null }, select: { id: true, name: true, remark: true, status: true, sort_order: true, branch_id: true }, orderBy: [{ sort_order: 'asc' }, { name: 'asc' }] });
  }
  async listEmployeeLevels() {
    return prisma.employee_levels.findMany({ where: { deleted_at: null }, select: { id: true, name: true, remark: true, status: true, sort_order: true, branch_id: true }, orderBy: [{ sort_order: 'asc' }, { name: 'asc' }] });
  }
  async listContractTypes() {
    return prisma.contract_types.findMany({ where: { deleted_at: null }, select: { id: true, name: true, status: true, sort_order: true, term: true, period_months: true, alert_days_before: true, branch_id: true }, orderBy: [{ sort_order: 'asc' }, { name: 'asc' }] });
  }
  async isGlobalAdmin(userId: string, email?: string | null) {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: userId }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : [])] },
      include: { app_roles: true }, orderBy: { updated_at: 'desc' },
    });
    const role = assignment?.app_roles;
    return Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
  }
  async listJobStatuses() {
    try {
      return await prisma.job_statuses.findMany({
        where: { deleted_at: null },
        orderBy: [{ sort_order: 'asc' }, { name: 'asc' }],
      });
    } catch (error) {
      // Older deployments have the original table but not the metadata columns
      // added by the newer migration. Keep the read-only lookup usable until
      // that migration is applied; create/update operations still need it.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2022') throw error;
      const rows = await prisma.$queryRaw<Array<{
        id: string;
        branch_id: string | null;
        name: string;
        description: string | null;
        sort_order: number | null;
        created_at: Date | null;
        updated_at: Date | null;
        deleted_at: Date | null;
      }>>`
        SELECT id, branch_id, name, description, sort_order, created_at, updated_at, deleted_at
        FROM public.job_statuses
        WHERE deleted_at IS NULL
        ORDER BY sort_order ASC NULLS LAST, name ASC
      `;
      return rows.map((row) => ({
        ...row,
        code: row.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
        color: '#3b82f6',
        status: 'active',
      }));
    }
  }
  async createJobStatus(input: { name: string; code: string; color: string; sort_order: number; status: 'active' | 'disabled' }) {
    const created = await prisma.job_statuses.create({ data: input });
    cacheService.invalidatePrefix('ref:');
    return created;
  }
  async updateJobStatus(id: string, input: { name?: string; code?: string; color?: string; status?: 'active' | 'disabled' }) {
    const updated = await prisma.job_statuses.update({
      where: { id },
      data: { ...input, updated_at: new Date() },
    });
    cacheService.invalidatePrefix('ref:');
    return updated;
  }
  async deleteJobStatus(id: string) {
    const deleted = await prisma.job_statuses.update({ where: { id }, data: { deleted_at: new Date() } });
    cacheService.invalidatePrefix('ref:');
    return deleted;
  }

  updateBranchProfile = updateBranchProfile;
  saveBranchWorkingHours = saveBranchWorkingHours;
  updateScheduleSettings = updateScheduleSettings;
  getWorkScheduleSettings = getWorkScheduleSettings;

  async getLeaveHrReviewerSetting() {
    const row = await prisma.system_settings.findUnique({ where: { key: 'leave_hr_reviewer_ids' }, select: { value: true } });
    return row?.value || null;
  }

  async setLeaveHrReviewerSetting(ids: string[], names: string[]) {
    const values = [
      { key: 'leave_hr_reviewer_ids', value: JSON.stringify(ids), type: 'json' },
      { key: 'leave_hr_reviewer_id', value: ids[0] || '', type: 'text' },
      { key: 'leave_hr_reviewer_names', value: JSON.stringify(names), type: 'json' },
      { key: 'leave_hr_reviewer_name', value: names.join(', '), type: 'text' },
    ];
    await prisma.$transaction(values.map((value) => prisma.system_settings.upsert({
      where: { key: value.key },
      create: value,
      update: { value: value.value, type: value.type },
    })));
    cacheService.invalidatePrefix('ref:system_settings');
    return { ids, names };
  }

  async getUserRoleBranch(email?: string) {
    if (!email) return null;
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { email: { equals: email, mode: 'insensitive' }, deleted_at: null },
      orderBy: { updated_at: 'desc' },
      include: { app_roles: { include: { branches: { select: { id: true, name: true } } } } },
    });
    const branch = assignment?.app_roles?.branches;
    return branch ? { id: branch.id, name: branch.name } : null;
  }

  async getUserRole(email?: string, userId?: string) {
    if (!email && !userId) return null;
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [
        ...(userId ? [{ user_id: userId }] : []),
        ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
      ] },
      orderBy: { user_id: 'desc' },
      include: { app_roles: true },
    });
    return assignment ? { ...assignment, app_roles: assignment.app_roles } : null;
  }

  /** companyId: undefined = every company; null = no company, so no devices. */
  async getBiometricDeviceReferences(companyId?: string | null) {
    if (companyId === null) return [];
    return prisma.biometric_devices.findMany({
      ...(companyId ? { where: { branch_id: companyId } } : {}),
      select: { id: true, branch_id: true, work_location_id: true, device_name: true, device_serial: true, status: true },
      orderBy: { id: 'asc' },
    });
  }

  async resolveUserIds(input: { employeeId?: string; email?: string; phone?: string; name?: string }) {
    // Every signed-in user may call this to address notifications, so lookups must name one
    // person: no partial names, short digit runs or wildcard characters.
    const email = input.email?.includes('@') && !input.email.includes('%') ? input.email : undefined;
    const phoneDigits = input.phone?.replace(/\D/g, '') ?? '';
    const name = input.name && !/[%_\\]/.test(input.name) ? input.name.trim() : undefined;
    const rows = await prisma.user_role_assignments.findMany({ where: { deleted_at: null, OR: [
      ...(input.employeeId ? [{ users: { id: input.employeeId } }] : []),
      ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
      ...(phoneDigits.length >= 8 ? [{ email: { contains: phoneDigits } }] : []),
      ...(name ? [{ display_name: { equals: name, mode: 'insensitive' as const } }] : []),
    ] }, select: { user_id: true }, take: 20 });
    return rows.map((row) => row.user_id).filter(Boolean);
  }

  /**
   * 1. Branches & Geofence Work Locations (TTL: 24 hours)
   */
  getBranches = getBranches;
  getWorkLocations = getWorkLocations;
  getWorkLocationScope = getWorkLocationScope;
  createWorkLocation = createWorkLocation;
  updateWorkLocation = updateWorkLocation;
  setDefaultWorkLocation = setDefaultWorkLocation;
  deleteWorkLocation = deleteWorkLocation;

  /**
   * 2. Departments & Divisions (TTL: 12 hours)
   */
  getDepartments = getDepartments;
  getDivisions = getDivisions;

  /**
   * 3. Public Holidays & Leave Types (TTL: 24 hours)
   */
  getLeaveTypes = getLeaveTypes;
  deleteLeaveType = deleteLeaveType;
  getLeaveApprovalFlows = getLeaveApprovalFlows;
  upsertLeaveApprovalFlow = upsertLeaveApprovalFlow;
  getLeaveApprovalGroups = getLeaveApprovalGroups;
  upsertLeaveApprovalGroup = upsertLeaveApprovalGroup;
  deleteLeaveApprovalGroup = deleteLeaveApprovalGroup;

  async getHolidays(year: number, branchId?: string) {
    const key = branchId ? `ref:holidays:${year}:${branchId}` : `ref:holidays:${year}:all`;
    return cacheService.getOrSet(
      key,
      async () => {
        return prisma.holidays.findMany({
          where: {
            year,
            deleted_at: null,
            ...(branchId ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : {}),
          },
          orderBy: { date: 'asc' },
        });
      },
      86400
    );
  }

  /**
   * 4. Shift Definitions & Templates (TTL: 6 hours)
   */
  async getShifts(branchId?: string) {
    const key = branchId ? `ref:shifts:${branchId}` : 'ref:shifts:all';
    return cacheService.getOrSet(
      key,
      async () => {
        return prisma.shifts.findMany({
          where: {
            ...(branchId ? { branch_id: branchId } : {}),
          },
          orderBy: { name: 'asc' },
        });
      },
      21600
    );
  }

  /**
   * 5. Roles, Permissions & App Access Matrix (TTL: 30 minutes)
   */
  async getAppAccessRoles() {
    return cacheService.getOrSet(
      'ref:app_access_roles',
      async () => {
        return prisma.app_access.findMany({
          where: { is_active: true },
          include: {
            employees: {
              select: { id: true, first_name: true, last_name: true, email: true },
            },
          },
        });
      },
      1800
    );
  }

  /**
   * 6. System Settings & Configuration (TTL: 1 hour)
   */
  async getSystemSettings() {
    return cacheService.getOrSet(
      'ref:system_settings',
      async () => {
        return prisma.system_settings.findMany();
      },
      3600
    );
  }

  /**
   * Invalidate Master & Reference Caches
   */
  invalidateReferenceCache(category: 'branches' | 'departments' | 'divisions' | 'leaves' | 'shifts' | 'roles' | 'settings' | 'all') {
    if (category === 'all') {
      cacheService.invalidatePrefix('ref:');
    } else {
      cacheService.invalidatePrefix(`ref:${category}`);
    }
  }
}

export const referenceDataService = new ReferenceDataService();
