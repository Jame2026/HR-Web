import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { hoursWorked, toMin } from '../modules/attendance/services/web-attendance-rules.js';

type ModelDelegate = Record<string, (...args: any[]) => Promise<any>>;
const model = (name: string) => (prisma as unknown as Record<string, ModelDelegate>)[name];

/** Task persistence boundary for the task HTTP handlers. Multi-row mutations use transaction(). */
export class TasksDataService {
  findFirst(name: string, args: unknown): Promise<any> { return model(name).findFirst(args); }
  findFirstOrThrow(name: string, args: unknown): Promise<any> { return model(name).findFirstOrThrow(args); }
  findMany(name: string, args: unknown): Promise<any[]> { return model(name).findMany(args); }
  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> { return prisma.$transaction(work); }

  createTask(input: { data: Record<string, unknown>; actorId: string; branchId: string | null; actorName: string; actorRole: string }) {
    return prisma.$transaction(async (tx) => {
      const task = await tx.tasks.create({ data: input.data as Prisma.tasksCreateInput });
      await tx.task_activities.create({ data: { task_id: task.id, actor_id: input.actorId, action: 'created', field: 'task' } });
      await tx.audit_logs.create({ data: { module: 'tasks', action: 'created', entity_type: 'task', entity_id: task.id, branch_id: input.branchId, actor_name: input.actorName, actor_role: input.actorRole, description: `Created task: ${task.title}` } });
      return task;
    });
  }

  updateTaskStatus(input: { id: string; previousStatus: string; status: string; actorId: string; branchId: string | null; actorName: string; actorRole: string; select: unknown }) {
    return prisma.$transaction(async (tx) => {
      const changed = await tx.tasks.updateMany({ where: { id: input.id, deleted_at: null, status: input.previousStatus }, data: { status: input.status, completed_at: input.status === 'done' ? new Date() : null, updated_at: new Date() } });
      if (changed.count !== 1) throw new ValidationError('Task changed while the request was in progress; reload and retry');
      await tx.task_activities.create({ data: { task_id: input.id, actor_id: input.actorId, action: 'status_changed', field: 'status', old_value: input.previousStatus, new_value: input.status } });
      await tx.audit_logs.create({ data: { module: 'tasks', action: 'updated', entity_type: 'task', entity_id: input.id, branch_id: input.branchId, actor_name: input.actorName, actor_role: input.actorRole, description: `Changed task status from ${input.previousStatus} to ${input.status}` } });
      return tx.tasks.findFirstOrThrow({ where: { id: input.id }, select: input.select as Prisma.tasksSelect });
    });
  }

  updateTask(input: { id: string; expectedUpdatedAt: Date; data: Record<string, unknown>; actorId: string | null; branchId: string | null; actorName: string; actorRole: string; description: string; activity: { action: string; field: string; old_value?: string; new_value?: string }; select: unknown }) {
    return prisma.$transaction(async (tx) => {
      const changed = await tx.tasks.updateMany({ where: { id: input.id, deleted_at: null, updated_at: input.expectedUpdatedAt }, data: input.data as Prisma.tasksUpdateManyMutationInput });
      if (changed.count !== 1) throw new ValidationError('Task changed while the request was in progress; reload and retry');
      await tx.task_activities.create({ data: { task_id: input.id, actor_id: input.actorId, ...input.activity } });
      await tx.audit_logs.create({ data: { module: 'tasks', action: 'updated', entity_type: 'task', entity_id: input.id, branch_id: input.branchId, actor_name: input.actorName, actor_role: input.actorRole, description: input.description } });
      return tx.tasks.findFirstOrThrow({ where: { id: input.id }, select: input.select as Prisma.tasksSelect });
    });
  }

  async deleteTask(input: { id: string; actorId: string | null; branchId: string | null; actorName: string; actorRole: string; title: string }) {
    return prisma.$transaction(async (tx) => {
      const changed = await tx.tasks.updateMany({ where: { id: input.id, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: input.actorId, updated_at: new Date() } });
      if (changed.count !== 1) return false;
      await tx.audit_logs.create({ data: { module: 'tasks', action: 'deleted', entity_type: 'task', entity_id: input.id, branch_id: input.branchId, actor_name: input.actorName, actor_role: input.actorRole, description: `Moved task to recycle bin: ${input.title}` } });
      return true;
    });
  }

  outsideWorkAttendance(input: { taskId: string; actorId: string; mode: 'check_in' | 'check_out'; location: any; mediaItems: any[]; now: Date; attendanceDate: Date; clockValue: Date; date: string; time: string; minutesOfDay: number; seconds: number; startTime: string; breakStart: string; breakEnd: string; locationId: string | null; actorName: string; actorRole: string; select: unknown }) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.tasks WHERE id = ${input.taskId}::uuid FOR UPDATE`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`outside-work-attendance:${input.actorId}`}))`;
      const current = await tx.tasks.findFirst({ where: { id: input.taskId, deleted_at: null }, select: input.select as Prisma.tasksSelect });
      if (!current || current.assigned_to !== input.actorId || !current.is_outside_work) throw new NotFoundError('Outside-work task not found');
      if (current.work_status === (input.mode === 'check_in' ? 'checked_in' : 'checked_out')) return { task: current, date: input.date, time: input.time, replayed: true };
      if (input.mode === 'check_in' && current.work_status === 'checked_out') throw new ConflictError('This outside-work task has already been checked out');
      if (input.mode === 'check_out' && current.work_status !== 'checked_in') throw new ConflictError('Check in to this outside-work task before checking out');

      const location = input.location;
      const mediaItems = input.mediaItems;
      const updateData = input.mode === 'check_in' ? {
        work_status: 'checked_in', work_checked_in_at: input.now,
        ...(location ? { work_lat: location.lat, work_lng: location.lng, work_accuracy_m: location.accuracy == null ? null : Math.round(location.accuracy), work_address: location.address ?? current.work_address } : {}),
        ...(mediaItems.length ? { work_image_url: current.work_image_url || mediaItems[0].url, work_media_urls: [...(Array.isArray(current.work_media_urls) ? current.work_media_urls : []), ...mediaItems] } : {}), updated_at: input.now,
      } : {
        work_status: 'checked_out', work_checked_out_at: input.now,
        ...(location ? { work_check_out_lat: location.lat, work_check_out_lng: location.lng, work_check_out_accuracy_m: location.accuracy == null ? null : Math.round(location.accuracy), work_check_out_address: location.address ?? null } : {}),
        ...(mediaItems.length ? { work_check_out_image_url: current.work_check_out_image_url || mediaItems[0].url, work_check_out_media_urls: [...(Array.isArray(current.work_check_out_media_urls) ? current.work_check_out_media_urls : []), ...mediaItems] } : {}), updated_at: input.now,
      };
      const updated = await tx.tasks.update({ where: { id: input.taskId }, data: updateData });
      const actionText = input.mode === 'check_in' ? 'checked in' : 'checked out';
      await tx.task_activities.create({ data: { task_id: input.taskId, actor_id: input.actorId, action: 'status_changed', field: 'work_status', old_value: current.work_status, new_value: `${updated.work_status}: ${actionText}${location?.address ? ` (${location.address})` : ''}` } });
      await tx.audit_logs.create({ data: { module: 'tasks', action: input.mode, entity_type: 'task', entity_id: input.taskId, branch_id: current.employees_tasks_assigned_toToemployees.branch_id, actor_name: input.actorName, actor_role: input.actorRole, description: `Employee ${actionText} outside-work task: ${current.title}` } });

      const existingAttendance = await tx.attendance_records.findUnique({ where: { employee_id_date: { employee_id: input.actorId, date: input.attendanceDate } } });
      let attendance = existingAttendance;
      if (input.mode === 'check_in') {
        const lateMinutes = Math.max(0, input.minutesOfDay - toMin(input.startTime));
        const missionNote = `Mission: "${current.title}" - Check-in at ${location?.address || current.work_address || 'field location'}`;
        if (existingAttendance) attendance = await tx.attendance_records.update({ where: { id: existingAttendance.id }, data: { clock_in: existingAttendance.clock_in || input.clockValue, notes: existingAttendance.notes ? `${existingAttendance.notes}\n${missionNote}` : missionNote, ...(input.locationId ? { work_location_id: input.locationId } : {}) } });
        else attendance = await tx.attendance_records.create({ data: { employee_id: input.actorId, date: input.attendanceDate, clock_in: input.clockValue, status: lateMinutes > 0 ? 'late' : 'ontime', late_minutes: lateMinutes, notes: missionNote, work_location_id: input.locationId } });
      } else if (existingAttendance) {
        const clockIn = existingAttendance.clock_in ? existingAttendance.clock_in.toISOString().slice(11, 19) : '08:00:00';
        const [hour, minute, second] = clockIn.split(':').map(Number);
        const seconds = hour * 3600 + minute * 60 + second;
        const worked = hoursWorked(seconds, input.minutesOfDay * 60 + input.seconds, input.breakStart, input.breakEnd);
        attendance = await tx.attendance_records.update({ where: { id: existingAttendance.id }, data: { clock_out: input.clockValue, hours_worked: worked > 0 ? worked : null } });
      }
      if (input.mode === 'check_in' && current.employees_tasks_assigned_toToemployees.reports_to) {
        const supervisorId = current.employees_tasks_assigned_toToemployees.reports_to;
        const supervisor = await tx.employees.findFirst({ where: { id: supervisorId, deleted_at: null }, select: { email: true } });
        if (supervisor?.email) {
          const account = await tx.user_role_assignments.findFirst({ where: { deleted_at: null, user_id: { not: null }, OR: [{ user_id: supervisorId }, { email: { equals: supervisor.email, mode: 'insensitive' } }] }, select: { user_id: true }, orderBy: { updated_at: 'desc' } });
          if (account?.user_id) await tx.notifications.create({ data: { recipient_user_id: account.user_id, branch_id: current.employees_tasks_assigned_toToemployees.branch_id, entity_id: input.taskId, source: 'attendance', type: 'info', title: 'Mission Check-in Recorded', message: `${input.actorName} checked in to outside mission "${current.title}" at ${input.time}.` } });
        }
      }
      const task = await tx.tasks.findFirstOrThrow({ where: { id: input.taskId }, select: input.select as Prisma.tasksSelect });
      return { task, attendance, date: input.date, time: input.time, replayed: false };
    });
  }
}

export const tasksDataService = new TasksDataService();
