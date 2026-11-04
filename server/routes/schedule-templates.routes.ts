import { routeParam } from '../utils/route-param.js';
import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validation.middleware.js';
import { scheduleTemplateController } from '../controllers/schedule-template.controller.js';

/** Attendance settings and schedule-template APIs, mounted at /attendance. */
const router = Router();
// Mounted inside the attendance router, which authenticates every request.

const uuid = z.string().uuid();
<<<<<<< HEAD
router.get('/settings/:key', scheduleTemplateController.getSetting);
router.put('/settings/:key', validateBody(z.object({ value: z.array(z.unknown()).max(5000) }).strict()), scheduleTemplateController.saveSetting);
router.get('/schedule-templates', scheduleTemplateController.listTemplates);
router.get('/schedule-template-assignments', scheduleTemplateController.listAssignments);
router.put('/schedule-templates/:id/assignments', validateBody(z.object({ employeeIds: z.array(uuid).max(5000) }).strict()), scheduleTemplateController.replaceAssignments);
router.delete('/schedule-templates/:id', scheduleTemplateController.deleteTemplate);
router.get('/schedule-matrix', scheduleTemplateController.scheduleMatrix);
router.get('/my-records', scheduleTemplateController.myRecords);
router.get('/my-shifts', scheduleTemplateController.myShifts);
=======
const MAX_SETTING_BYTES = 1_000_000;
/** Whitelisted keys and the module whose company-wide holders may change them. */
const SETTINGS: Record<string, string> = { schedule_templates: 'shifts', overtime_types: 'attendance' };

function settingKey(raw: string) {
  if (!Object.hasOwn(SETTINGS, raw)) throw new NotFoundError('Unknown attendance setting');
  return raw;
}

function assertCompanyWide(access: ModuleAccess) {
  if (!access.global && access.branchId) throw new ForbiddenError('Company-wide access is required to change this setting');
}

// Settings are read by every schedule and overtime screen, so any signed-in user may read them.
router.get('/settings/:key', async (req, res, next) => {
  try {
    const key = settingKey(routeParam(req.params.key));
    const row = await prisma.system_settings.findUnique({ where: { key }, select: { value: true, updated_at: true } });
    res.json({ success: true, data: { key, value: row?.value ?? null, updated_at: row?.updated_at ?? null } });
  } catch (error) { next(error); }
});

router.put('/settings/:key', validateBody(z.object({ value: z.array(z.unknown()).max(5000) }).strict()), async (req, res, next) => {
  try {
    const key = settingKey(routeParam(req.params.key));
    assertCompanyWide(await requireModuleAccess(req, SETTINGS[key]));
    const value = JSON.stringify(req.body.value);
    if (Buffer.byteLength(value) > MAX_SETTING_BYTES) throw new ValidationError('Setting is too large');
    await prisma.system_settings.upsert({ where: { key }, create: { key, value, type: 'json' }, update: { value, updated_at: new Date() } });
    res.json({ success: true, data: { key } });
  } catch (error) { next(error); }
});

router.get('/schedule-templates', async (_req, res, next) => {
  try {
    const rows = await prisma.schedule_templates.findMany({
      where: { deleted_at: null },
      include: { schedule_template_assignments: { select: { employee_id: true } } },
    });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/schedule-template-assignments', async (_req, res, next) => {
  try {
    const rows = await prisma.schedule_template_assignments.findMany({ select: { id: true, template_id: true, employee_id: true, created_at: true } });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

async function loadTemplate(id: string) {
  if (!uuid.safeParse(id).success) throw new ValidationError('Invalid template ID');
  const row = await prisma.schedule_templates.findFirst({ where: { id, deleted_at: null }, select: { id: true } });
  if (!row) throw new NotFoundError('Schedule template not found');
  return row;
}

router.put('/schedule-templates/:id/assignments', validateBody(z.object({ employeeIds: z.array(uuid).max(5000) }).strict()), async (req, res, next) => {
  try {
    const access = await requireModuleAccess(req, 'shifts');
    const template = await loadTemplate(routeParam(req.params.id));
    const employeeIds = [...new Set(req.body.employeeIds as string[])];
    const employees = await prisma.employees.findMany({ where: { id: { in: employeeIds }, deleted_at: null }, select: { branch_id: true } });
    if (employees.length !== employeeIds.length) throw new ValidationError('An assigned employee does not exist');
    if (!access.global && access.branchId && employees.some((employee) => employee.branch_id !== access.branchId)) {
      throw new ForbiddenError('Employees from another branch cannot be assigned');
    }
    // Replacing the list also removes other branches' assignments, so it needs company-wide access unless none exist.
    if (!access.global && access.branchId) {
      const foreign = await prisma.schedule_template_assignments.count({
        where: { template_id: template.id, employees: { OR: [{ branch_id: { not: access.branchId } }, { branch_id: null }] } },
      });
      if (foreign) throw new ForbiddenError('Template has assignments in another branch');
    }
    await prisma.$transaction([
      prisma.schedule_template_assignments.deleteMany({ where: { template_id: template.id } }),
      prisma.schedule_template_assignments.createMany({ data: employeeIds.map((employee_id) => ({ template_id: template.id, employee_id })) }),
    ]);
    res.json({ success: true, data: { count: employeeIds.length } });
  } catch (error) { next(error); }
});

router.delete('/schedule-templates/:id', async (req, res, next) => {
  try {
    assertCompanyWide(await requireModuleAccess(req, 'shifts'));
    const template = await loadTemplate(routeParam(req.params.id));
    await prisma.$transaction([
      prisma.schedule_templates.update({ where: { id: template.id }, data: { deleted_at: new Date() } }),
      prisma.schedule_template_assignments.deleteMany({ where: { template_id: template.id } }),
    ]);
    res.json({ success: true, data: { id: template.id } });
  } catch (error) { next(error); }
});

const time = (value: Date | null) => (value ? value.toISOString().slice(11, 19) : null);
const day = (value: Date) => value.toISOString().slice(0, 10);

/** Everything the monthly schedule matrix needs, limited to employees the caller may see ('attendance' module). */
router.get('/schedule-matrix', async (req, res, next) => {
  try {
    const query = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('month must be YYYY-MM');
    const access = await getModuleAccess(req, 'attendance');
    const [year, month] = query.data.month.split('-').map(Number);
    const from = new Date(Date.UTC(year, month - 1, 1));
    const to = new Date(Date.UTC(year, month, 0));
    const employees = await prisma.employees.findMany({
      where: { deleted_at: null, ...employeeScopeWhere(access) },
      select: { id: true, first_name: true, last_name: true, employee_code: true, biometric_user_id: true, role: true, department: true, avatar_url: true, branch_id: true, status: true, employment_type: true, contract_type: true, default_work_location_id: true, branches: { select: { name: true } } },
      orderBy: { first_name: 'asc' },
    });
    const employeeIds = employees.map((employee) => employee.id);
    const branchFilter = access.global || !access.branchId ? {} : { OR: [{ branch_id: access.branchId }, { branch_id: null }] };
    const [attendance, shifts, shiftAssignments, templateAssignments] = await Promise.all([
      prisma.attendance_records.findMany({
        where: { employee_id: { in: employeeIds }, date: { gte: from, lte: to }, deleted_at: null },
        select: { id: true, employee_id: true, date: true, clock_in: true, clock_out: true, status: true, hours_worked: true },
      }),
      prisma.shifts.findMany({
        where: { deleted_at: null, ...branchFilter },
        select: { id: true, name: true, code: true, start_time: true, end_time: true, color: true, department: true, branch_id: true, notes: true, is_overnight: true, shift_date: true },
        orderBy: { name: 'asc' },
      }),
      prisma.shift_assignments.findMany({ where: { employee_id: { in: employeeIds }, deleted_at: null }, select: { id: true, shift_id: true, employee_id: true, status: true } }),
      prisma.schedule_template_assignments.findMany({ where: { employee_id: { in: employeeIds } }, select: { id: true, template_id: true, employee_id: true } }),
    ]);
    res.json({ success: true, data: {
      employees,
      attendance: attendance.map((row) => ({ ...row, date: day(row.date), clock_in: time(row.clock_in), clock_out: time(row.clock_out), hours_worked: row.hours_worked == null ? null : Number(row.hours_worked) })),
      shifts: shifts.map((row) => ({ ...row, start_time: time(row.start_time), end_time: time(row.end_time), shift_date: day(row.shift_date) })),
      shiftAssignments,
      templateAssignments,
    } });
  } catch (error) { next(error); }
});

/** The caller's own attendance records (self-service). Optional from/to as YYYY-MM-DD. */
router.get('/my-records', async (req, res, next) => {
  try {
    const query = z.object({ from: z.iso.date().optional(), to: z.iso.date().optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('from and to must be YYYY-MM-DD');
    if (!req.user?.employeeId) return res.json({ success: true, data: [] });
    const rows = await prisma.attendance_records.findMany({
      where: {
        employee_id: req.user.employeeId, deleted_at: null,
        ...(query.data.from || query.data.to ? { date: { ...(query.data.from ? { gte: day0(query.data.from) } : {}), ...(query.data.to ? { lte: day0(query.data.to) } : {}) } } : {}),
      },
      orderBy: { date: 'desc' }, take: 1000,
    });
    res.json({ success: true, data: rows.map((row) => serializeModelRow('attendance_records', row as unknown as Record<string, unknown>)) });
  } catch (error) { next(error); }
});

/** The caller's own shift assignments with their shifts (self-service check-in). */
router.get('/my-shifts', async (req, res, next) => {
  try {
    if (!req.user?.employeeId) return res.json({ success: true, data: [] });
    const rows = await prisma.shift_assignments.findMany({
      where: { employee_id: req.user.employeeId, deleted_at: null },
      select: { id: true, shifts: { select: { id: true, start_time: true, end_time: true, shift_date: true, name: true } } },
    });
    res.json({ success: true, data: rows.map(({ shifts, ...row }) => ({ ...row, shift: shifts ? serializeModelRow('shifts', shifts as unknown as Record<string, unknown>) : null })) });
  } catch (error) { next(error); }
});
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0

export const scheduleTemplateRoutes = router;
