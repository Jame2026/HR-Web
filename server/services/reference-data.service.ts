import { prisma } from '../config/database.js';
import { cacheService } from './cache.service.js';

export class ReferenceDataService {
  async getWorkScheduleSettings() {
    const keys = [
      'working_days', 'work_start_time', 'work_end_time',
      'saturday_start_time', 'saturday_end_time', 'break_start_time', 'break_end_time',
      'late_grace_minutes', 'early_leave_grace_minutes', 'checkout_reminder_minutes', 'timezone',
    ];
    const rows = await prisma.system_settings.findMany({
      where: { OR: [
        { key: { in: keys } },
        { key: { startsWith: 'bu_auto_checkout_enabled_' } },
        { key: { startsWith: 'bu_auto_checkout_time_' } },
        { key: { startsWith: 'bu_four_punch_' } },
      ] },
      select: { key: true, value: true },
    });
    return rows.map((row) => ({ key: row.key, value: row.value ?? '' }));
  }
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

  async getBiometricDeviceReferences() {
    return prisma.biometric_devices.findMany({
      select: { id: true, branch_id: true, work_location_id: true, device_name: true, device_serial: true, status: true },
      orderBy: { id: 'asc' },
    });
  }

  async getManagedShifts(branchId: string) {
    const shifts = await prisma.shifts.findMany({ where: { deleted_at: null, branch_id: branchId }, orderBy: [{ shift_date: 'asc' }, { start_time: 'asc' }], include: { branches: { select: { name: true, location: true } } } });
    const ids = shifts.map((shift) => shift.id);
    const assignments = await prisma.shift_assignments.findMany({ where: { deleted_at: null, shift_id: { in: ids } }, include: { employees: { select: { first_name: true, last_name: true, display_name: true, full_name: true, role: true, department: true, avatar_url: true, branch_id: true } } } });
    return { shifts, assignments };
  }
  async resolveUserIds(input: { employeeId?: string; email?: string; phone?: string; name?: string }) {
    const rows = await prisma.user_role_assignments.findMany({ where: { deleted_at: null, OR: [
      ...(input.employeeId ? [{ users: { id: input.employeeId } }] : []),
      ...(input.email ? [{ email: { equals: input.email, mode: 'insensitive' as const } }] : []),
      ...(input.phone ? [{ email: { contains: input.phone.replace(/\D/g, '') } }] : []),
      ...(input.name ? [{ display_name: { contains: input.name, mode: 'insensitive' as const } }] : []),
    ] }, select: { user_id: true } });
    return rows.map((row) => row.user_id).filter(Boolean);
  }
  async createManagedShift(data: any) { return prisma.shifts.create({ data: { ...data, capacity: Number(data.capacity) || 1 } }); }
  async updateManagedShift(id: string, data: any) { return prisma.shifts.update({ where: { id }, data: { ...data, capacity: Number(data.capacity) || 1 } }); }
  async deleteManagedShift(id: string) { return prisma.shifts.update({ where: { id }, data: { deleted_at: new Date() } }); }
  async bulkDeleteManagedShifts(ids: string[]) { return prisma.shifts.updateMany({ where: { id: { in: ids } }, data: { deleted_at: new Date() } }); }
  async copyManagedShiftWeek(input: { shifts: any[]; assignments: { shift_id: string; employee_id: string }[] }) {
    return prisma.$transaction(async (tx) => {
      const map = new Map<string, string>();
      const created: any[] = [];
      for (const item of input.shifts || []) {
        const { sourceId, ...data } = item;
        const date = new Date(data.shift_date); date.setDate(date.getDate() + 7);
        const shift = await tx.shifts.create({ data: { ...data, shift_date: date } });
        map.set(sourceId, shift.id); created.push(shift);
      }
      const assignments = (input.assignments || []).map((a) => ({ shift_id: map.get(a.shift_id), employee_id: a.employee_id, status: 'scheduled' })).filter((a) => a.shift_id);
      if (assignments.length) await tx.shift_assignments.createMany({ data: assignments as any });
      return created;
    });
  }

  async assignManagedShiftEmployees(shiftId: string, employeeIds: string[]) {
    const shift = await prisma.shifts.findFirst({ where: { id: shiftId, deleted_at: null }, select: { capacity: true } });
    if (!shift) throw new Error('Shift not found');
    const existing = await prisma.shift_assignments.count({ where: { shift_id: shiftId, deleted_at: null } });
    const ids = [...new Set(employeeIds)].slice(0, Math.max(0, (shift.capacity || 1) - existing));
    if (!ids.length) return [];
    return prisma.shift_assignments.createMany({ data: ids.map((employee_id) => ({ shift_id: shiftId, employee_id, status: 'scheduled' })) });
  }

  async removeManagedShiftAssignment(assignmentId: string) {
    return prisma.shift_assignments.update({ where: { id: assignmentId }, data: { deleted_at: new Date() } });
  }


  /**
   * 1. Branches & Geofence Work Locations (TTL: 24 hours)
   */
  async getBranches() {
    return cacheService.getOrSet(
      'ref:branches',
      async () => {
        return prisma.branches.findMany({
          where: { deleted_at: null },
          orderBy: { name: 'asc' },
        });
      },
      86400
    );
  }

  async getWorkLocations(branchId?: string) {
    const key = branchId ? `ref:work_locations:${branchId}` : 'ref:work_locations:all';
    return cacheService.getOrSet(
      key,
      async () => {
        return prisma.work_locations.findMany({
          where: {
            deleted_at: null,
            ...(branchId ? { branch_id: branchId } : {}),
          },
          orderBy: { name: 'asc' },
        });
      },
      86400
    );
  }

  /**
   * 2. Departments & Divisions (TTL: 12 hours)
   */
  async getDepartments(branchId?: string) {
    const key = branchId ? `ref:departments:${branchId}` : 'ref:departments:all';
    return cacheService.getOrSet(
      key,
      async () => {
        return prisma.departments.findMany({
          where: {
            deleted_at: null,
            ...(branchId ? { branch_id: branchId } : {}),
          },
          orderBy: { name: 'asc' },
        });
      },
      43200
    );
  }

  async getDivisions(branchId?: string) {
    const key = branchId ? `ref:divisions:${branchId}` : 'ref:divisions:all';
    return cacheService.getOrSet(
      key,
      async () => {
        return prisma.divisions.findMany({
          where: {
            deleted_at: null,
            ...(branchId ? { branch_id: branchId } : {}),
          },
          orderBy: { name: 'asc' },
        });
      },
      43200
    );
  }

  /**
   * 3. Public Holidays & Leave Types (TTL: 24 hours)
   */
  async getLeaveTypes() {
    return cacheService.getOrSet(
      'ref:leave_types',
      async () => {
        return prisma.leave_types.findMany({
          where: { is_active: true },
          orderBy: { name: 'asc' },
        });
      },
      86400
    );
  }
  async deleteLeaveType(id: string) { return prisma.leave_types.update({ where: { id }, data: { is_active: false } }); }
  async getLeaveApprovalFlows() { return prisma.$queryRawUnsafe('SELECT * FROM public.leave_approval_flows ORDER BY unit_name'); }
  async upsertLeaveApprovalFlow(data: any) { return prisma.$queryRawUnsafe('INSERT INTO public.leave_approval_flows (id,unit_id,unit_name,is_site,flow_name,steps,apply_to,updated_at) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,now()) ON CONFLICT (unit_id) DO UPDATE SET unit_name=EXCLUDED.unit_name,is_site=EXCLUDED.is_site,flow_name=EXCLUDED.flow_name,steps=EXCLUDED.steps,apply_to=EXCLUDED.apply_to,updated_at=now() RETURNING *', data.id, data.unit_id, data.unit_name, data.is_site ?? false, data.flow_name ?? '', JSON.stringify(data.steps || []), JSON.stringify(data.apply_to || {})); }
  async getLeaveApprovalGroups() { return prisma.$queryRawUnsafe('SELECT * FROM public.leave_approval_groups ORDER BY sort_order'); }
  async upsertLeaveApprovalGroup(data: any) { return prisma.$queryRawUnsafe('INSERT INTO public.leave_approval_groups (id,flow_name,sort_order,business_units,sites,departments,positions,employee_types,steps,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,now()) ON CONFLICT (id) DO UPDATE SET flow_name=EXCLUDED.flow_name,sort_order=EXCLUDED.sort_order,business_units=EXCLUDED.business_units,sites=EXCLUDED.sites,departments=EXCLUDED.departments,positions=EXCLUDED.positions,employee_types=EXCLUDED.employee_types,steps=EXCLUDED.steps,updated_at=now() RETURNING *', data.id, data.flow_name, data.sort_order ?? 15, data.business_units || [], data.sites || [], data.departments || [], data.positions || [], data.employee_types || [], JSON.stringify(data.steps || [])); }
  async deleteLeaveApprovalGroup(id: string) { return prisma.$executeRawUnsafe('DELETE FROM public.leave_approval_groups WHERE id = $1', id); }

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
