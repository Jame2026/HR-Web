import { z } from 'zod';
import { prisma } from '../config/database.js';
import { NotFoundError, ValidationError } from '../utils/http-error.js';

// ── Shared primitives ─────────────────────────────────────────────────────────
export const uuidSchema   = z.string().uuid();
const statusEnum          = z.enum(['todo', 'in_progress', 'done', 'cancelled']);
const priorityEnum        = z.enum(['low', 'medium', 'high', 'urgent']);

// ── Query schemas ─────────────────────────────────────────────────────────────
export const ListMissionsSchema = z.object({
  employeeId:      z.string().optional(),
  status:          statusEnum.optional(),
  is_outside_work: z.enum(['true', 'false', 'any']).optional(),
}).strict();

// ── Body schemas ──────────────────────────────────────────────────────────────
export const MissionCreateSchema = z.object({
  assigned_to:    z.string().trim().min(1),
  assigned_by:    z.string().trim().min(1).optional(),
  title:          z.string().trim().min(1).max(255),
  description:    z.string().trim().max(5000).nullable().optional(),
  status:         statusEnum.default('todo'),
  priority:       priorityEnum.default('medium'),
  due_date:       z.string().optional().nullable(),
  is_outside_work: z.boolean().default(false),
}).strict();

export const MissionUpdateSchema = z.object({
  title:          z.string().trim().min(1).max(255).optional(),
  description:    z.string().trim().max(5000).nullable().optional(),
  status:         statusEnum.optional(),
  priority:       priorityEnum.optional(),
  due_date:       z.string().nullable().optional(),
  completed_at:   z.string().nullable().optional(),
  is_outside_work: z.boolean().optional(),
}).strict();

// ── TypeScript types ──────────────────────────────────────────────────────────
export type ListMissionsQuery = z.infer<typeof ListMissionsSchema>;
export type MissionCreateDTO  = z.infer<typeof MissionCreateSchema>;
export type MissionUpdateDTO  = z.infer<typeof MissionUpdateSchema>;

// ── Shared DB helpers (used by service) ───────────────────────────────────────
export const EMPLOYEE_SELECT = {
  id: true, first_name: true, last_name: true, display_name: true,
  full_name: true, employee_code: true, avatar_url: true,
  department: true, division: true, position: true, role: true, branch_id: true, reports_to: true, line_manager: true,
  branches: { select: { id: true, name: true } },
} as const;

export function parseDate(value: unknown): Date {
  const s = String(value);
  const d = new Date(s.length === 10 ? `${s}T00:00:00.000Z` : s);
  if (isNaN(d.getTime())) throw new ValidationError(`Invalid date: ${s}`);
  return d;
}

export function serializeTask(task: any) {
  const {
    employees_tasks_assigned_toToemployees: emp,
    employees_tasks_assigned_byToemployees: by,
    ...rest
  } = task;
  return {
    ...rest,
    work_status:        rest.work_status        ?? 'pending',
    work_lat:           rest.work_lat           != null ? Number(rest.work_lat)           : null,
    work_lng:           rest.work_lng           != null ? Number(rest.work_lng)           : null,
    work_check_out_lat: rest.work_check_out_lat != null ? Number(rest.work_check_out_lat) : null,
    work_check_out_lng: rest.work_check_out_lng != null ? Number(rest.work_check_out_lng) : null,
    employees:             emp ?? undefined,
    assigned_by_employee:  by  ?? undefined,
  };
}

export async function loadTask(id: string) {
  if (!uuidSchema.safeParse(id).success) throw new ValidationError('Invalid task ID');
  const task = await prisma.tasks.findFirst({
    where: { id, deleted_at: null },
    include: { employees_tasks_assigned_toToemployees: { select: { id: true, branch_id: true } } },
  });
  if (!task) throw new NotFoundError('Mission not found');
  const emp = task.employees_tasks_assigned_toToemployees;
  return { task, owner: { employeeId: emp.id, branchId: emp.branch_id } };
}
