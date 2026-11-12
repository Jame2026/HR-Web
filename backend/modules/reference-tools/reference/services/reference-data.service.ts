import { prisma } from '../../../../config/database.js';
import { cacheService } from '../../../../services/cache.service.js';
import { ValidationError } from '../../../../utils/http-error.js';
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

  async updateBranchProfile(branchId: string, profile: Record<string, unknown>) {
    const { is_biometrics_enabled, ...branchData } = profile;
    const result = await prisma.$transaction(async (tx) => {
      const branch = await tx.branches.update({ where: { id: branchId }, data: branchData as Prisma.branchesUncheckedUpdateInput });
      await tx.system_settings.upsert({
        where: { key: `bu_profile_${branchId}` },
        create: { key: `bu_profile_${branchId}`, value: JSON.stringify(profile), type: 'json' },
        update: { value: JSON.stringify(profile), updated_at: new Date() },
      });
      return { ...branch, is_biometrics_enabled: Boolean(is_biometrics_enabled) };
    });
    cacheService.invalidatePrefix('ref:');
    cacheService.invalidatePrefix('http:');
    return result;
  }

  async saveBranchWorkingHours(branchId: string, input: Record<string, unknown>) {
    const timeFields = [
      'work_start_time', 'work_end_time', 'break_start_time', 'break_end_time',
      'morning_check_in_start', 'morning_check_in_end', 'morning_check_out_start', 'morning_check_out_end',
      'afternoon_check_in_start', 'afternoon_check_in_end', 'afternoon_check_out_start', 'afternoon_check_out_end',
    ];
    const data: Record<string, unknown> = {};
    for (const key of timeFields) {
      const value = input[key];
      if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) throw new ValidationError(`Invalid time value for ${key}`);
      const [hours, minutes, seconds = '00'] = value.split(':');
      data[key] = new Date(`1970-01-01T${hours}:${minutes}:${seconds}.000Z`);
    }
    for (const key of ['late_grace_minutes', 'early_leave_grace_minutes']) {
      const value = input[key];
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 1440) throw new ValidationError(`Invalid minute value for ${key}`);
      data[key] = value;
    }
    if (typeof input.is_four_punch_enabled !== 'boolean') throw new ValidationError('is_four_punch_enabled must be boolean');
    data.is_four_punch_enabled = input.is_four_punch_enabled;
    const autoTime = input.auto_checkout_time;
    if (typeof autoTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(autoTime)) throw new ValidationError('Invalid auto_checkout_time');
    if (typeof input.is_auto_checkout_enabled !== 'boolean') throw new ValidationError('is_auto_checkout_enabled must be boolean');

    await prisma.$transaction(async (tx) => {
      await tx.branches.update({ where: { id: branchId }, data: data as Prisma.branchesUncheckedUpdateInput });
      await tx.work_locations.updateMany({ where: { branch_id: branchId, deleted_at: null }, data: data as Prisma.work_locationsUncheckedUpdateManyInput });
      const entries = [
        { key: `bu_four_punch_${branchId}`, value: String(input.is_four_punch_enabled) },
        { key: `bu_auto_checkout_time_${branchId}`, value: autoTime },
        { key: `bu_auto_checkout_enabled_${branchId}`, value: String(input.is_auto_checkout_enabled) },
      ];
      for (const entry of entries) {
        await tx.system_settings.upsert({ where: { key: entry.key }, create: { ...entry, type: 'string' }, update: { value: entry.value, updated_at: new Date() } });
      }
    });
    cacheService.invalidatePrefix('ref:');
    cacheService.invalidatePrefix('http:');
    return { branchId, updatedWorkLocations: true };
  }

  async updateScheduleSettings(scope: 'branch' | 'work-location', id: string, settings: Record<string, unknown>) {
    const timeFields = new Set([
      'work_start_time', 'work_end_time', 'break_start_time', 'break_end_time',
      'morning_check_in_start', 'morning_check_in_end', 'morning_check_out_start', 'morning_check_out_end',
      'afternoon_check_in_start', 'afternoon_check_in_end', 'afternoon_check_out_start', 'afternoon_check_out_end',
    ]);
    const numberFields = new Set(['late_grace_minutes', 'early_leave_grace_minutes']);
    const booleanFields = new Set(['is_four_punch_enabled']);
    const allowed = new Set([...timeFields, ...numberFields, ...booleanFields]);
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(settings)) {
      if (!allowed.has(key)) throw new ValidationError(`Unsupported ${scope} schedule setting: ${key}`);
      if (timeFields.has(key)) {
        if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) throw new ValidationError(`Invalid time value for ${key}`);
        const [hours, minutes, seconds = '00'] = value.split(':');
        data[key] = new Date(`1970-01-01T${hours}:${minutes}:${seconds}.000Z`);
      } else if (numberFields.has(key)) {
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 1440) throw new ValidationError(`Invalid minute value for ${key}`);
        data[key] = value;
      } else {
        if (typeof value !== 'boolean') throw new ValidationError(`Invalid boolean value for ${key}`);
        data[key] = value;
      }
    }
    if (!Object.keys(data).length) throw new ValidationError('At least one schedule setting is required');
    const updated = scope === 'branch'
      ? await prisma.branches.update({ where: { id }, data })
      : await prisma.work_locations.update({ where: { id }, data });
    cacheService.invalidatePrefix('ref:');
    cacheService.invalidatePrefix('http:');
    return updated;
  }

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

  async resolveUserIds(input: { employeeId?: string; email?: string; phone?: string; name?: string }) {
    const rows = await prisma.user_role_assignments.findMany({ where: { deleted_at: null, OR: [
      ...(input.employeeId ? [{ users: { id: input.employeeId } }] : []),
      ...(input.email ? [{ email: { equals: input.email, mode: 'insensitive' as const } }] : []),
      ...(input.phone ? [{ email: { contains: input.phone.replace(/\D/g, '') } }] : []),
      ...(input.name ? [{ display_name: { contains: input.name, mode: 'insensitive' as const } }] : []),
    ] }, select: { user_id: true } });
    return rows.map((row) => row.user_id).filter(Boolean);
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
  getWorkLocationScope(id: string) {
    return prisma.work_locations.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true } });
  }

  async createWorkLocation(input: Record<string, unknown>) {
    const { auto_checkout_time, is_auto_checkout_enabled, additional_branch_ids: _additional, ...data } = input;
    const site = await prisma.$transaction(async (tx) => {
      const created = await tx.work_locations.create({ data: data as Prisma.work_locationsUncheckedCreateInput });
      if (typeof auto_checkout_time === 'string') await tx.system_settings.upsert({ where: { key: `site_auto_checkout_time_${created.id}` }, create: { key: `site_auto_checkout_time_${created.id}`, value: auto_checkout_time, type: 'string' }, update: { value: auto_checkout_time, updated_at: new Date() } });
      if (typeof is_auto_checkout_enabled === 'boolean') await tx.system_settings.upsert({ where: { key: `site_auto_checkout_enabled_${created.id}` }, create: { key: `site_auto_checkout_enabled_${created.id}`, value: String(is_auto_checkout_enabled), type: 'string' }, update: { value: String(is_auto_checkout_enabled), updated_at: new Date() } });
      return created;
    });
    cacheService.invalidatePrefix('ref:work_locations');
    return site;
  }
  async updateWorkLocation(id: string, input: Record<string, unknown>) {
    const { auto_checkout_time, is_auto_checkout_enabled, additional_branch_ids: _additional, ...data } = input;
    const site = await prisma.$transaction(async (tx) => {
      const updated = await tx.work_locations.update({ where: { id }, data: data as Prisma.work_locationsUncheckedUpdateInput });
      for (const [key, value] of [[`site_auto_checkout_time_${id}`, auto_checkout_time], [`site_auto_checkout_enabled_${id}`, is_auto_checkout_enabled === undefined ? undefined : String(is_auto_checkout_enabled)]] as const) {
        if (value === undefined) continue;
        await tx.system_settings.upsert({ where: { key }, create: { key, value: String(value), type: 'string' }, update: { value: String(value), updated_at: new Date() } });
      }
      return updated;
    });
    cacheService.invalidatePrefix('ref:work_locations');
    return site;
  }
  async setDefaultWorkLocation(id: string) {
    const site = await prisma.$transaction(async (tx) => {
      const selected = await tx.work_locations.findUniqueOrThrow({ where: { id } });
      await tx.work_locations.updateMany({ where: { branch_id: selected.branch_id, deleted_at: null }, data: { is_default: false } });
      return tx.work_locations.update({ where: { id }, data: { is_default: true } });
    });
    cacheService.invalidatePrefix('ref:work_locations');
    return site;
  }
  async deleteWorkLocation(id: string) {
    const site = await prisma.work_locations.update({ where: { id }, data: { deleted_at: new Date() } });
    cacheService.invalidatePrefix('ref:work_locations');
    return site;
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
  async getLeaveApprovalFlows(unitId?: string) {
    if (unitId) return prisma.$queryRaw`SELECT * FROM public.leave_approval_flows WHERE unit_id = ${unitId} ORDER BY unit_name`;
    return prisma.$queryRaw`SELECT * FROM public.leave_approval_flows ORDER BY unit_name`;
  }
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
