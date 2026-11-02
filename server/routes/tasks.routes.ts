import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { getModuleAccess, requireModuleAccess, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { projectEmployee } from '../services/employee-projection.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { env } from '../config/env.js';
import { cacheService } from '../services/cache.service.js';
import { dayTimes, hoursWorked, toMin } from '../services/web-attendance-rules.js';
import { loadDay } from '../services/self-attendance.service.js';
import { sendTelegramNotification } from '../services/telegram.service.js';
import { syncOutsideWorkAttendance } from '../services/outside-work-attendance.service.js';

const router = Router();
router.use(authenticate);

const uuid = z.string().uuid();
const taskSchema = z.object({
  title: z.string().trim().min(1).max(300), description: z.string().max(20000).nullable().optional(),
  assigned_to: uuid, status: z.enum(['todo', 'in_progress', 'blocked', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(), due_date: z.iso.date().nullable().optional(),
  is_outside_work: z.boolean().optional(), work_address: z.string().max(2000).nullable().optional(),
  work_lat: z.number().min(-90).max(90).nullable().optional(), work_lng: z.number().min(-180).max(180).nullable().optional(),
  work_accuracy_m: z.number().int().min(0).max(100000).nullable().optional(),
}).strict();
const updateSchema = taskSchema.partial().refine((data) => Object.keys(data).length > 0, 'At least one field is required');
const statusSchema = z.object({ status: z.enum(['todo', 'in_progress', 'blocked', 'done']) }).strict();
const outsideWorkSchema = z.object({
  mode: z.enum(['check_in', 'check_out']),
  location: z.object({
    lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
    accuracy: z.number().min(0).max(100000).nullable().optional(), address: z.string().trim().max(2000).nullable().optional(),
  }).strict().nullable().optional(),
  mediaItems: z.array(z.object({ url: z.url().max(2048), type: z.enum(['image', 'video']), name: z.string().trim().min(1).max(255) }).strict()).max(10).default([]),
}).strict().superRefine((value, context) => {
  if (value.mode === 'check_out' && value.mediaItems.length === 0) context.addIssue({ code: 'custom', path: ['mediaItems'], message: 'At least one checkout evidence file is required' });
});
const taskSelect = {
  id: true, title: true, description: true, assigned_to: true, assigned_by: true, status: true, priority: true,
  due_date: true, completed_at: true, created_at: true, updated_at: true, is_outside_work: true, work_status: true,
  work_checked_in_at: true, work_checked_out_at: true, work_lat: true, work_lng: true, work_accuracy_m: true,
  work_address: true, work_image_url: true, work_check_out_lat: true, work_check_out_lng: true,
  work_check_out_accuracy_m: true, work_check_out_address: true, work_check_out_image_url: true,
  work_media_urls: true, work_check_out_media_urls: true,
  employees_tasks_assigned_toToemployees: { select: {
    id: true, first_name: true, last_name: true, display_name: true, full_name: true, department: true,
    avatar_url: true, branch_id: true, email: true, role: true, reports_to: true,
  } },
} as const;

type TaskRow = Awaited<ReturnType<typeof prisma.tasks.findFirst<{ select: typeof taskSelect }>>>;
function serializeTask(row: NonNullable<TaskRow>) {
  const employee = row.employees_tasks_assigned_toToemployees;
  return {
    ...row,
    due_date: row.due_date?.toISOString().slice(0, 10) ?? null,
    work_lat: row.work_lat == null ? null : Number(row.work_lat),
    work_lng: row.work_lng == null ? null : Number(row.work_lng),
    work_check_out_lat: row.work_check_out_lat == null ? null : Number(row.work_check_out_lat),
    work_check_out_lng: row.work_check_out_lng == null ? null : Number(row.work_check_out_lng),
    employees: employee ? projectEmployee(employee, false) : null,
  };
}

function mediaKeyForTask(value: string, taskId: string, mode: 'check_in' | 'check_out') {
  if (!env.S3_PUBLIC_URL) return false;
  try {
    const base = new URL(env.S3_PUBLIC_URL);
    const url = new URL(value);
    const basePath = base.pathname.replace(/\/+$/, '');
    if (url.origin !== base.origin || !url.pathname.startsWith(`${basePath}/`)) return false;
    const rawKey = decodeURIComponent(url.pathname.slice(basePath.length + 1));
    const key = rawKey.replace(/^(avatars|documents)\//, '');
    const prefix = `outside-work/${taskId}/${mode === 'check_in' ? 'in' : 'out'}/`;
    return key.startsWith(prefix) && /^[^/]{1,180}$/.test(key.slice(prefix.length));
  } catch { return false; }
}

function escapeHtml(value: string) { return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!); }

async function actorEmployeeId(req: Parameters<typeof getModuleAccess>[0], access: ModuleAccess) {
  if (access.employeeId) return access.employeeId;
  if (!req.user?.email) return null;
  const employee = await prisma.employees.findFirst({
    where: { email: { equals: req.user.email, mode: 'insensitive' }, deleted_at: null }, select: { id: true },
  });
  return employee?.id ?? null;
}

async function taskRoleFlags(req: Parameters<typeof getModuleAccess>[0]) {
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: { task_view_all_employees: true, task_view_own_branch: true } } },
    orderBy: { updated_at: 'desc' },
  });
  return assignment?.app_roles ?? { task_view_all_employees: false, task_view_own_branch: false };
}

async function loadTask(id: string, access: ModuleAccess, actorId: string | null, flags: Awaited<ReturnType<typeof taskRoleFlags>>) {
  const task = await prisma.tasks.findFirst({ where: { id, deleted_at: null }, select: { ...taskSelect, employees_tasks_assigned_byToemployees: { select: { branch_id: true } } } });
  if (!task) throw new NotFoundError('Task not found');
  const own = Boolean(actorId && (task.assigned_to === actorId || task.assigned_by === actorId));
  const branchVisible = Boolean(access.hasModule && flags.task_view_own_branch && access.branchId && task.employees_tasks_assigned_toToemployees.branch_id === access.branchId);
  if (!(access.global || (access.hasModule && flags.task_view_all_employees) || branchVisible || own)) throw new ForbiddenError('Task access is not permitted');
  return task;
}

function assertAssigneeScope(access: ModuleAccess, flags: Awaited<ReturnType<typeof taskRoleFlags>>, branchId: string | null, employeeId: string, actorId: string) {
  if (employeeId === actorId) return;
  if (access.global || (access.hasModule && flags.task_view_all_employees)) return;
  if (access.hasModule && flags.task_view_own_branch && access.branchId && branchId === access.branchId) return;
  throw new ForbiddenError('Assigning tasks outside the permitted employee scope is not allowed');
}

router.get('/', async (req, res, next) => {
  try {
    const query = z.object({ branchId: uuid.optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid task filters', query.error.flatten());
    const access = await getModuleAccess(req, 'tasks');
    const actorId = await actorEmployeeId(req, access);
    const flags = await taskRoleFlags(req);
    const branchId = query.data.branchId;
    if (branchId && access.hasModule && !access.global && access.branchId && branchId !== access.branchId && !flags.task_view_all_employees) {
      throw new ForbiddenError('Task access to another branch is not permitted');
    }
    const canSeeAll = access.global || (access.hasModule && flags.task_view_all_employees);
    const scopeOr: Record<string, unknown>[] = [];
    const visibleBranch = branchId || (access.hasModule && flags.task_view_own_branch ? access.branchId : undefined);
    if (visibleBranch && (canSeeAll || (access.hasModule && flags.task_view_own_branch))) {
      scopeOr.push({ employees_tasks_assigned_toToemployees: { branch_id: visibleBranch } });
    }
    if (actorId) scopeOr.push({ assigned_to: actorId }, { assigned_by: actorId });
    const where = { deleted_at: null, ...(canSeeAll && !branchId ? {} : scopeOr.length ? { OR: scopeOr } : { id: '00000000-0000-0000-0000-000000000000' }) };
    const rows = await prisma.tasks.findMany({ where, select: taskSelect, orderBy: { created_at: 'desc' }, take: 2000 });
    return res.json({ success: true, data: rows.map(serializeTask) });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = taskSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid task', parsed.error.flatten());
    const access = await requireModuleAccess(req, 'tasks');
    const flags = await taskRoleFlags(req);
    const actorId = await actorEmployeeId(req, access);
    if (!actorId) throw new ForbiddenError('An employee profile is required to create tasks');
    const assignee = await prisma.employees.findFirst({ where: { id: parsed.data.assigned_to, deleted_at: null }, select: { id: true, branch_id: true } });
    if (!assignee) throw new NotFoundError('Assignee not found');
    assertAssigneeScope(access, flags, assignee.branch_id, assignee.id, actorId);
    const row = await prisma.$transaction(async (tx) => {
      const task = await tx.tasks.create({ data: {
        title: parsed.data.title, description: parsed.data.description ?? null, assigned_to: assignee.id, assigned_by: actorId,
        status: parsed.data.status ?? 'todo', priority: parsed.data.priority ?? 'medium',
        due_date: parsed.data.due_date ? new Date(`${parsed.data.due_date}T00:00:00.000Z`) : null,
        is_outside_work: parsed.data.is_outside_work ?? false,
        work_address: parsed.data.is_outside_work ? parsed.data.work_address ?? null : null,
        work_lat: parsed.data.is_outside_work ? parsed.data.work_lat ?? null : null,
        work_lng: parsed.data.is_outside_work ? parsed.data.work_lng ?? null : null,
        work_accuracy_m: parsed.data.is_outside_work ? parsed.data.work_accuracy_m ?? null : null,
        completed_at: parsed.data.status === 'done' ? new Date() : null,
      } });
      await tx.task_activities.create({ data: { task_id: task.id, actor_id: actorId, action: 'created', field: 'task' } });
      await tx.audit_logs.create({ data: {
        module: 'tasks', action: 'created', entity_type: 'task', entity_id: task.id, branch_id: assignee.branch_id,
        actor_name: req.user?.email || actorId, actor_role: req.user?.role || 'Staff', description: `Created task: ${task.title}`,
      } });
      return task;
    });
    const result = await prisma.tasks.findFirstOrThrow({ where: { id: row.id }, select: taskSelect });
    return res.status(201).json({ success: true, data: serializeTask(result) });
  } catch (error) { next(error); }
});

router.get('/:taskId', async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.taskId);
    if (!id.success) throw new ValidationError('Invalid task ID');
    const access = await getModuleAccess(req, 'tasks');
    const actorId = await actorEmployeeId(req, access);
    const flags = await taskRoleFlags(req);
    await loadTask(id.data, access, actorId, flags);
    const row = await prisma.tasks.findFirstOrThrow({ where: { id: id.data, deleted_at: null }, select: taskSelect });
    return res.json({ success: true, data: serializeTask(row) });
  } catch (error) { next(error); }
});

router.get('/:taskId/activities', async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.taskId);
    if (!id.success) throw new ValidationError('Invalid task ID');
    const access = await getModuleAccess(req, 'tasks');
    const actorId = await actorEmployeeId(req, access);
    const flags = await taskRoleFlags(req);
    await loadTask(id.data, access, actorId, flags);
    const rows = await prisma.task_activities.findMany({
      where: { task_id: id.data }, orderBy: { created_at: 'desc' }, take: 500,
      include: { employees: { select: { id: true, first_name: true, last_name: true, display_name: true, avatar_url: true } } },
    });
    return res.json({ success: true, data: rows.map((row) => ({ ...row, employees: row.employees ? projectEmployee(row.employees, false) : null })) });
  } catch (error) { next(error); }
});

router.post('/outside-work/sync-attendance', async (req, res, next) => {
  try {
    const access = await getModuleAccess(req, 'tasks');
    const employeeId = await actorEmployeeId(req, access);
    if (!employeeId) throw new ForbiddenError('No employee record is linked to this account');
    const changed = await syncOutsideWorkAttendance(employeeId);
    if (changed) cacheService.invalidatePrefix('attendance:');
    return res.json({ success: true, data: { changed } });
  } catch (error) { next(error); }
});

router.post('/:taskId/outside-work', async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.taskId);
    const parsed = outsideWorkSchema.safeParse(req.body);
    if (!id.success) throw new ValidationError('Invalid task ID');
    if (!parsed.success) throw new ValidationError('Invalid outside-work check-in/out', parsed.error.flatten());
    const access = await getModuleAccess(req, 'tasks');
    const actorId = await actorEmployeeId(req, access);
    const flags = await taskRoleFlags(req);
    const task = await loadTask(id.data, access, actorId, flags);
    if (!actorId || actorId !== task.assigned_to) throw new ForbiddenError('Only the assigned employee can check in or out of this task');
    if (!task.is_outside_work) throw new ValidationError('This task is not configured for outside work');
    if (parsed.data.mediaItems.some((item) => !mediaKeyForTask(item.url, id.data, parsed.data.mode))) {
      throw new ValidationError('Evidence files must be uploaded to this task check-in/out folder');
    }

    const now = new Date();
    const { ctx, clock, defaultWorkLocationId } = await loadDay(actorId, now);
    let locationId = defaultWorkLocationId;
    if (!locationId) {
      const employee = await prisma.employees.findFirst({ where: { id: actorId, deleted_at: null }, select: { branch_id: true } });
      if (employee?.branch_id) {
        const defaultLocation = await prisma.work_locations.findFirst({ where: { branch_id: employee.branch_id, is_default: true, deleted_at: null }, select: { id: true } });
        locationId = defaultLocation?.id ?? null;
      }
    }
    const schedule = dayTimes(ctx);
    const attendanceDate = new Date(`${clock.ymd}T00:00:00.000Z`);
    const clockValue = new Date(`1970-01-01T${clock.time}Z`);
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.tasks WHERE id = ${id.data}::uuid FOR UPDATE`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`outside-work-attendance:${actorId}`}))`;
      const current = await tx.tasks.findFirst({ where: { id: id.data, deleted_at: null }, select: taskSelect });
      if (!current || current.assigned_to !== actorId || !current.is_outside_work) throw new NotFoundError('Outside-work task not found');
      const mode = parsed.data.mode;
      if (current.work_status === (mode === 'check_in' ? 'checked_in' : 'checked_out')) {
        return { task: current, date: clock.ymd, time: clock.time, replayed: true };
      }
      if (mode === 'check_in' && current.work_status === 'checked_out') throw new ConflictError('This outside-work task has already been checked out');
      if (mode === 'check_out' && current.work_status !== 'checked_in') throw new ConflictError('Check in to this outside-work task before checking out');

      const location = parsed.data.location;
      const mediaItems = parsed.data.mediaItems;
      const updateData = mode === 'check_in' ? {
        work_status: 'checked_in', work_checked_in_at: now,
        ...(location ? { work_lat: location.lat, work_lng: location.lng, work_accuracy_m: location.accuracy == null ? null : Math.round(location.accuracy), work_address: location.address ?? current.work_address } : {}),
        ...(mediaItems.length ? { work_image_url: current.work_image_url || mediaItems[0].url, work_media_urls: [...(Array.isArray(current.work_media_urls) ? current.work_media_urls : []), ...mediaItems] } : {}),
        updated_at: now,
      } : {
        work_status: 'checked_out', work_checked_out_at: now,
        ...(location ? { work_check_out_lat: location.lat, work_check_out_lng: location.lng, work_check_out_accuracy_m: location.accuracy == null ? null : Math.round(location.accuracy), work_check_out_address: location.address ?? null } : {}),
        ...(mediaItems.length ? { work_check_out_image_url: current.work_check_out_image_url || mediaItems[0].url, work_check_out_media_urls: [...(Array.isArray(current.work_check_out_media_urls) ? current.work_check_out_media_urls : []), ...mediaItems] } : {}),
        updated_at: now,
      };
      const updated = await tx.tasks.update({ where: { id: id.data }, data: updateData });
      const actionText = mode === 'check_in' ? 'checked in' : 'checked out';
      const activityLocation = location?.address ? ` (${location.address})` : '';
      await tx.task_activities.create({ data: {
        task_id: id.data, actor_id: actorId, action: 'status_changed', field: 'work_status',
        old_value: current.work_status, new_value: `${updated.work_status}: ${actionText}${activityLocation}`,
      } });
      await tx.audit_logs.create({ data: {
        module: 'tasks', action: mode, entity_type: 'task', entity_id: id.data,
        branch_id: current.employees_tasks_assigned_toToemployees.branch_id, actor_name: req.user?.email || actorId,
        actor_role: req.user?.role || 'Staff', description: `Employee ${actionText} outside-work task: ${current.title}`,
      } });

      const existingAttendance = await tx.attendance_records.findUnique({ where: { employee_id_date: { employee_id: actorId, date: attendanceDate } } });
      let attendance = existingAttendance;
      if (mode === 'check_in') {
        const lateMinutes = Math.max(0, clock.minutesOfDay - toMin(schedule.startTime));
        const missionNote = `Mission: "${current.title}" - Check-in at ${location?.address || current.work_address || 'field location'}`;
        if (existingAttendance) {
          attendance = await tx.attendance_records.update({
            where: { id: existingAttendance.id },
            data: {
              clock_in: existingAttendance.clock_in || clockValue,
              notes: existingAttendance.notes ? `${existingAttendance.notes}\n${missionNote}` : missionNote,
              ...(locationId ? { work_location_id: locationId } : {}),
            },
          });
        } else {
          attendance = await tx.attendance_records.create({
            data: {
              employee_id: actorId, date: attendanceDate, clock_in: clockValue,
              status: lateMinutes > 0 ? 'late' : 'ontime', late_minutes: lateMinutes, notes: missionNote,
              work_location_id: locationId,
            },
          });
        }
      } else if (existingAttendance) {
        const clockIn = existingAttendance.clock_in ? existingAttendance.clock_in.toISOString().slice(11, 19) : '08:00:00';
        const [hour, minute, second] = clockIn.split(':').map(Number);
        const worked = hoursWorked(hour * 3600 + minute * 60 + second, clock.minutesOfDay * 60 + clock.ss, schedule.breakStart, schedule.breakEnd);
        attendance = await tx.attendance_records.update({ where: { id: existingAttendance.id }, data: { clock_out: clockValue, hours_worked: worked > 0 ? worked : null } });
      }
      if (mode === 'check_in' && current.employees_tasks_assigned_toToemployees.reports_to) {
        const supervisor = await tx.employees.findFirst({ where: { id: current.employees_tasks_assigned_toToemployees.reports_to, deleted_at: null }, select: { email: true } });
        if (supervisor?.email) {
          const account = await tx.user_role_assignments.findFirst({ where: {
            deleted_at: null, user_id: { not: null }, OR: [{ user_id: current.employees_tasks_assigned_toToemployees.reports_to }, { email: { equals: supervisor.email, mode: 'insensitive' } }],
          }, select: { user_id: true }, orderBy: { updated_at: 'desc' } });
          if (account?.user_id) await tx.notifications.create({ data: {
            recipient_user_id: account.user_id, branch_id: current.employees_tasks_assigned_toToemployees.branch_id,
            entity_id: id.data, source: 'attendance', type: 'info', title: 'Mission Check-in Recorded',
            message: `${req.user?.email || 'An employee'} checked in to outside mission "${current.title}" at ${clock.time}.`,
          } });
        }
      }
      const fullTask = await tx.tasks.findFirstOrThrow({ where: { id: id.data }, select: taskSelect });
      return { task: fullTask, attendance, date: clock.ymd, time: clock.time, replayed: false };
    });

    if (!result.replayed) {
      cacheService.invalidatePrefix('attendance:');
      cacheService.invalidatePrefix('http:');
      if (parsed.data.mode === 'check_in') {
        const employee = task.employees_tasks_assigned_toToemployees;
        const name = `${employee.last_name || ''} ${employee.first_name || ''}`.trim();
        const location = parsed.data.location;
        const message = [
          '📍 <b>Mission Check-in Alert</b>', '',
          `👤 <b>Employee:</b> ${escapeHtml(name || 'Mission Member')} (${escapeHtml(employee.role || 'Team Member')} • ${escapeHtml(employee.department || 'Operations')})`,
          `📋 <b>Mission:</b> ${escapeHtml(task.title)}`, `🕒 <b>Time:</b> ${result.time}`,
          ...(location?.address ? [`📍 <b>Location:</b> ${escapeHtml(location.address)}`] : []),
          ...(location ? [`🌐 <b>GPS:</b> ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`] : []),
          ...(parsed.data.mediaItems.length ? ['📷 <i>Check-in photo attached</i>'] : []),
        ].join('\n');
        void sendTelegramNotification(message);
      }
    }
    return res.json({ success: true, data: { ...serializeTask(result.task), attendance: result.attendance, date: result.date, time: result.time } });
  } catch (error) { next(error); }
});

router.patch('/:taskId/status', async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.taskId);
    const parsed = statusSchema.safeParse(req.body);
    if (!id.success) throw new ValidationError('Invalid task ID');
    if (!parsed.success) throw new ValidationError('Invalid task status', parsed.error.flatten());
    const access = await getModuleAccess(req, 'tasks');
    const actorId = await actorEmployeeId(req, access);
    const flags = await taskRoleFlags(req);
    const existing = await loadTask(id.data, access, actorId, flags);
    if (existing.assigned_to !== actorId && !(access.hasModule && (access.global || flags.task_view_all_employees || flags.task_view_own_branch))) {
      throw new ForbiddenError('Only the assignee or an authorized task manager can change status');
    }
    const row = await prisma.$transaction(async (tx) => {
      const updated = await tx.tasks.updateMany({
        where: { id: id.data, deleted_at: null, status: existing.status },
        data: { status: parsed.data.status, completed_at: parsed.data.status === 'done' ? new Date() : null, updated_at: new Date() },
      });
      if (updated.count !== 1) throw new ValidationError('Task changed while the request was in progress; reload and retry');
      await tx.task_activities.create({ data: { task_id: id.data, actor_id: actorId, action: 'status_changed', field: 'status', old_value: existing.status, new_value: parsed.data.status } });
      await tx.audit_logs.create({ data: {
        module: 'tasks', action: 'updated', entity_type: 'task', entity_id: id.data,
        branch_id: existing.employees_tasks_assigned_toToemployees.branch_id, actor_name: req.user?.email || actorId || 'Unknown',
        actor_role: req.user?.role || 'Staff', description: `Changed task status from ${existing.status} to ${parsed.data.status}`,
      } });
      return tx.tasks.findFirstOrThrow({ where: { id: id.data }, select: taskSelect });
    });
    return res.json({ success: true, data: serializeTask(row) });
  } catch (error) { next(error); }
});

router.patch('/:taskId', async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.taskId);
    const parsed = updateSchema.safeParse(req.body);
    if (!id.success) throw new ValidationError('Invalid task ID');
    if (!parsed.success) throw new ValidationError('Invalid task update', parsed.error.flatten());
    const access = await requireModuleAccess(req, 'tasks');
    const actorId = await actorEmployeeId(req, access);
    const flags = await taskRoleFlags(req);
    const existing = await loadTask(id.data, access, actorId, flags);
    if (existing.assigned_by !== actorId && !(access.global || (access.hasModule && (flags.task_view_all_employees || flags.task_view_own_branch)))) throw new ForbiddenError('Only the creator or an authorized task manager can edit this task');
    let auditBranchId = existing.employees_tasks_assigned_toToemployees.branch_id;
    if (parsed.data.assigned_to) {
      const assignee = await prisma.employees.findFirst({ where: { id: parsed.data.assigned_to, deleted_at: null }, select: { id: true, branch_id: true } });
      if (!assignee) throw new NotFoundError('Assignee not found');
      assertAssigneeScope(access, flags, assignee.branch_id, assignee.id, actorId || '');
      auditBranchId = assignee.branch_id;
    }
    const data = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.tasks.updateMany({
        where: { id: id.data, deleted_at: null, updated_at: existing.updated_at },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}), ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.assigned_to !== undefined ? { assigned_to: data.assigned_to } : {}), ...(data.status !== undefined ? { status: data.status, completed_at: data.status === 'done' ? new Date() : null } : {}),
          ...(data.priority !== undefined ? { priority: data.priority } : {}), ...(data.due_date !== undefined ? { due_date: data.due_date ? new Date(`${data.due_date}T00:00:00.000Z`) : null } : {}),
          ...(data.is_outside_work !== undefined ? { is_outside_work: data.is_outside_work } : {}),
          ...(data.work_address !== undefined ? { work_address: data.work_address } : {}), ...(data.work_lat !== undefined ? { work_lat: data.work_lat } : {}),
          ...(data.work_lng !== undefined ? { work_lng: data.work_lng } : {}), ...(data.work_accuracy_m !== undefined ? { work_accuracy_m: data.work_accuracy_m } : {}), updated_at: new Date(),
        },
      });
      if (result.count !== 1) throw new ValidationError('Task changed while the request was in progress; reload and retry');
      const reassigned = data.assigned_to !== undefined && data.assigned_to !== existing.assigned_to;
      await tx.task_activities.create({ data: {
        task_id: id.data, actor_id: actorId, action: reassigned ? 'assigned' : 'updated',
        field: reassigned ? 'assigned_to' : 'task_details', ...(reassigned ? { old_value: existing.assigned_to, new_value: data.assigned_to! } : {}),
      } });
      await tx.audit_logs.create({ data: {
        module: 'tasks', action: 'updated', entity_type: 'task', entity_id: id.data,
        branch_id: auditBranchId, actor_name: req.user?.email || actorId || 'Unknown',
        actor_role: req.user?.role || 'Staff', description: `Updated task: ${existing.title}`,
      } });
      return tx.tasks.findFirstOrThrow({ where: { id: id.data }, select: taskSelect });
    });
    return res.json({ success: true, data: serializeTask(updated) });
  } catch (error) { next(error); }
});

router.delete('/:taskId', async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.taskId);
    if (!id.success) throw new ValidationError('Invalid task ID');
    const access = await requireModuleAccess(req, 'tasks');
    const actorId = await actorEmployeeId(req, access);
    const flags = await taskRoleFlags(req);
    const existing = await loadTask(id.data, access, actorId, flags);
    if (existing.assigned_by !== actorId && !(access.global || (access.hasModule && (flags.task_view_all_employees || flags.task_view_own_branch)))) throw new ForbiddenError('Only the creator or an authorized task manager can delete this task');
    await prisma.$transaction(async (tx) => {
      const deleted = await tx.tasks.updateMany({ where: { id: id.data, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: actorId, updated_at: new Date() } });
      if (deleted.count !== 1) throw new NotFoundError('Task not found');
      await tx.audit_logs.create({ data: {
        module: 'tasks', action: 'deleted', entity_type: 'task', entity_id: id.data,
        branch_id: existing.employees_tasks_assigned_toToemployees.branch_id, actor_name: req.user?.email || actorId || 'Unknown',
        actor_role: req.user?.role || 'Staff', description: `Moved task to recycle bin: ${existing.title}`,
      } });
    });
    return res.json({ success: true, data: { id: id.data } });
  } catch (error) { next(error); }
});

export const taskRoutes = router;
