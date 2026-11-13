import { prisma } from '../../../config/database.js';
import { ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../../../utils/http-error.js';

export interface HolidayAccess { branchId: string | null; global: boolean; canManage: boolean }
export interface HolidayActor { id: string; email?: string; branchId?: string | null; employeeId?: string | null }

export class HolidayService {
  async scope(user: HolidayActor): Promise<HolidayAccess> {
    if (!user.id) throw new UnauthorizedError();
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: user.id }, ...(user.email ? [{ email: { equals: user.email, mode: 'insensitive' as const } }] : [])] },
      include: { app_roles: true }, orderBy: { updated_at: 'desc' },
    });
    const role = assignment?.app_roles;
    const branchId = role?.branch_id || user.branchId || null;
    const global = Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
    return { branchId, global, canManage: global || Boolean(role?.allowed_modules.includes('leave-calendar')) };
  }

  list(year: number, access: HolidayAccess) {
    return prisma.holidays.findMany({
      where: { year, deleted_at: null, ...(!access.global ? { OR: [{ branch_id: null }, ...(access.branchId ? [{ branch_id: access.branchId }] : [])] } : {}) },
      orderBy: { date: 'asc' },
    });
  }
  countEmployees(access: HolidayAccess, user: HolidayActor) {
    if (access.global) return prisma.employees.count({ where: { deleted_at: null } });
    if (access.branchId) return prisma.employees.count({ where: { deleted_at: null, branch_id: access.branchId } });
    return prisma.employees.count({ where: { deleted_at: null, id: user.employeeId || user.id } });
  }
  listTypes() { return prisma.holiday_types.findMany({ where: { deleted_at: null }, orderBy: { created_at: 'asc' } }); }
  upsertDefaultTypes(values: { code: string; name: string; remark: string | null }[]) {
    return prisma.$transaction(values.map((value) => prisma.holiday_types.upsert({ where: { code: value.code }, create: { ...value, is_default: true }, update: { ...value, is_default: true, deleted_at: null } })));
  }
  async createType(value: { code: string; name: string; remark?: string | null }) {
    if (await prisma.holiday_types.findUnique({ where: { code: value.code } })) throw new ValidationError('A holiday type with this code already exists');
    return prisma.holiday_types.create({ data: { ...value, is_default: false } });
  }
  async updateType(id: string, value: { code: string; name: string; remark?: string | null }) {
    const existing = await prisma.holiday_types.findUnique({ where: { id } });
    if (!existing || existing.deleted_at) throw new NotFoundError('Holiday type not found');
    return prisma.holiday_types.update({ where: { id }, data: value });
  }
  async deleteType(id: string) {
    const existing = await prisma.holiday_types.findUnique({ where: { id } });
    if (!existing || existing.deleted_at) throw new NotFoundError('Holiday type not found');
    await prisma.holiday_types.update({ where: { id }, data: { deleted_at: new Date() } });
  }
  sync(input: { year: number; branch_id: string | null; holidays: Array<{ date: string; name: string; local_name?: string | null; year: number; is_paid: boolean; branch_id?: string | null }> }) {
    return prisma.$transaction(async (tx) => {
      for (const value of input.holidays) {
        const date = new Date(`${value.date}T00:00:00.000Z`);
        const existing = await tx.holidays.findFirst({ where: { date, branch_id: input.branch_id, deleted_at: null } });
        const data = { ...value, date, branch_id: input.branch_id };
        if (existing) await tx.holidays.update({ where: { id: existing.id }, data });
        else await tx.holidays.create({ data });
      }
    });
  }
  async copyYear(fromYear: number, toYear: number, access: HolidayAccess) {
    if (!access.global && !access.branchId) throw new ForbiddenError();
    const source = await prisma.holidays.findMany({ where: { year: fromYear, deleted_at: null, ...(access.global ? {} : { branch_id: access.branchId }) } });
    const targetDates = source.map((row) => `${toYear}-${row.date.toISOString().slice(5, 10)}`);
    if (targetDates.some((date) => Number.isNaN(new Date(date).getTime()) || new Date(date).toISOString().slice(0, 10) !== date)) throw new ValidationError('A source holiday date is invalid in the target year');
    return prisma.$transaction(async (tx) => {
      let created = 0;
      for (let index = 0; index < source.length; index += 1) {
        const row = source[index];
        const date = new Date(`${targetDates[index]}T00:00:00.000Z`);
        const existing = await tx.holidays.findFirst({ where: { date, branch_id: row.branch_id, deleted_at: null } });
        if (existing) continue;
        await tx.holidays.create({ data: { date, year: toYear, name: row.name, local_name: row.local_name, is_paid: row.is_paid, branch_id: row.branch_id } });
        created += 1;
      }
      return created;
    });
  }
  deleteYear(year: number, access: HolidayAccess) {
    return prisma.holidays.updateMany({ where: { year, deleted_at: null, ...(access.global ? {} : { branch_id: access.branchId }) }, data: { deleted_at: new Date() } });
  }
  async createHoliday(value: { date: string; name: string; local_name?: string | null; year: number; is_paid: boolean; branch_id?: string | null }) {
    const date = new Date(`${value.date}T00:00:00.000Z`);
    if (await prisma.holidays.findFirst({ where: { date, branch_id: value.branch_id ?? null, deleted_at: null } })) throw new ValidationError('A holiday already exists on this date for this branch');
    return prisma.holidays.create({ data: { ...value, date, branch_id: value.branch_id ?? null } });
  }
  findHoliday(id: string) { return prisma.holidays.findUnique({ where: { id } }); }
  updateHoliday(id: string, value: { date: string; name: string; local_name?: string | null; year: number; is_paid: boolean; branch_id?: string | null }) {
    return prisma.holidays.update({ where: { id }, data: { ...value, date: new Date(`${value.date}T00:00:00.000Z`), branch_id: value.branch_id ?? null } });
  }
  deleteHoliday(id: string) { return prisma.holidays.update({ where: { id }, data: { deleted_at: new Date() } }); }
}

export const holidayService = new HolidayService();
