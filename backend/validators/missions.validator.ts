import { z } from 'zod';
import { prisma } from '../config/database.js';
import { NotFoundError, ValidationError } from '../utils/http-error.js';
import { MissionStatus } from '../modules/missions/constants/mission-status.enums.js';

// ── Shared primitives ─────────────────────────────────────────────────────────
export const uuidSchema   = z.uuid();
const statusEnum          = z.enum([MissionStatus.Todo, MissionStatus.InProgress, MissionStatus.Done, MissionStatus.Cancelled]);
const priorityEnum        = z.enum(['low', 'medium', 'high', 'urgent']);

// ── Query schemas ─────────────────────────────────────────────────────────────
export const ListMissionsSchema = z.object({
  employeeId:      z.string().optional(),
  status:          z.enum(MissionStatus).optional(),
  is_outside_work: z.enum(['true', 'false', 'any']).optional(),
}).strict();

// ── Body schemas ──────────────────────────────────────────────────────────────
export const MissionCreateSchema = z.object({
  assigned_to:       z.string().trim().min(1),
  assigned_by:       z.string().trim().min(1).optional(),
  title:             z.string().trim().min(1).max(255),
  description:       z.string().trim().max(5000).nullable().optional(),
  mission_type:      z.string().trim().optional(),
  mission_for:       z.enum(['daily', 'hourly', 'half_day']).optional(),
  from_date:         z.string().optional().nullable(),
  to_date:           z.string().optional().nullable(),
  from_time:         z.string().optional().nullable(),
  to_time:           z.string().optional().nullable(),
  total_days:        z.number().optional().nullable(),
  remark:            z.string().trim().optional().nullable(),
  attachment_url:    z.string().optional().nullable(),
  attachment_name:   z.string().optional().nullable(),
  team_employee_ids: z.array(z.string()).optional().nullable(),
  status:            statusEnum.default(MissionStatus.Todo),
  priority:          priorityEnum.default('medium'),
  due_date:          z.string().optional().nullable(),
  is_outside_work:   z.boolean().default(false).optional(),
}).strict();

export const MissionUpdateSchema = z.object({
  title:             z.string().trim().min(1).max(255).optional(),
  description:       z.string().trim().max(5000).nullable().optional(),
  mission_type:      z.string().trim().optional(),
  mission_for:       z.enum(['daily', 'hourly', 'half_day']).optional(),
  from_date:         z.string().optional().nullable(),
  to_date:           z.string().optional().nullable(),
  from_time:         z.string().optional().nullable(),
  to_time:           z.string().optional().nullable(),
  total_days:        z.number().optional().nullable(),
  remark:            z.string().trim().optional().nullable(),
  attachment_url:    z.string().optional().nullable(),
  attachment_name:   z.string().optional().nullable(),
  team_employee_ids: z.array(z.string()).optional().nullable(),
  status:            statusEnum.optional(),
  priority:          priorityEnum.optional(),
  due_date:          z.string().nullable().optional(),
  completed_at:      z.string().nullable().optional(),
  is_outside_work:   z.boolean().optional(),
}).strict();

export const MissionTypeSchema = z.object({
  id: z.string().trim().min(1).max(100),
  code: z.string().trim().max(100),
  name: z.string().trim().min(1).max(255),
  remark: z.string().max(2000).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(['Active', 'Disabled', 'active', 'inactive']),
  color: z.string().max(100).optional(),
}).strict();

export const SaveMissionTypesSchema = z.array(MissionTypeSchema).max(100).superRefine((types, ctx) => {
  const ids = new Set<string>();
  const codes = new Set<string>();
  types.forEach((type, index) => {
    const code = type.code.toLowerCase();
    if (ids.has(type.id)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, 'id'], message: 'Mission type IDs must be unique' });
    if (code && codes.has(code)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, 'code'], message: 'Mission type codes must be unique' });
    ids.add(type.id);
    if (code) codes.add(code);
  });
});

export const MissionCommentSchema = z.object({
  content: z.string().trim().min(1).max(5000),
}).strict();

// ── TypeScript types ──────────────────────────────────────────────────────────
export type ListMissionsQuery = z.infer<typeof ListMissionsSchema>;
export type MissionCreateDTO  = z.infer<typeof MissionCreateSchema>;
export type MissionUpdateDTO  = z.infer<typeof MissionUpdateSchema>;

// ── Shared DB helpers (used by service) ───────────────────────────────────────
export const EMPLOYEE_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  display_name: true,
  full_name: true,
  employee_code: true,
  avatar_url: true,
  department: true,
  division: true,
  position: true,
  employee_level: true,
  bu_full_name: true,
  code_bu: true,
  default_work_location_id: true,
  start_date: true,
  role: true,
  branch_id: true,
  reports_to: true,
  line_manager: true,
  site: true,
  employment_type: true,
  contract_type: true,
  contract_rate: true,
  contract_rate_currency: true,
  contract_rate_frequency: true,
  basic_salary: true,
  join_date: true,
  status: true,
  head_of_department: true,
  head_of_department_id: true,
  branches: { select: { id: true, name: true } },
  employees: {
    select: {
      id: true,
      first_name: true,
      last_name: true,
      display_name: true,
      full_name: true,
      position: true,
      avatar_url: true,
      employee_code: true,
    },
  },
} as const;

export function parseDate(value: unknown): Date {
  const s = String(value);
  const d = new Date(s.length === 10 ? `${s}T00:00:00.000Z` : s);
  if (Number.isNaN(d.getTime())) throw new ValidationError(`Invalid date: ${s}`);
  return d;
}

function formatMissionDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  return (typeof value === 'string' ? value : value.toISOString()).slice(0, 10);
}

export function serializeMission(m: any) {
  const {
    employees_missions_employee_idToemployees: emp,
    employees_missions_assigned_byToemployees: by,
    ...rest
  } = m;

  let parsedTeamIds: string[] = [];
  if (Array.isArray(rest.team_employee_ids)) {
    parsedTeamIds = rest.team_employee_ids;
  } else if (typeof rest.team_employee_ids === 'string') {
    try {
      const p = JSON.parse(rest.team_employee_ids);
      if (Array.isArray(p)) parsedTeamIds = p;
    } catch {
      // ignore
    }
  }

  return {
    ...rest,
    assigned_to: rest.employee_id,
    from_date: formatMissionDate(rest.from_date),
    to_date: formatMissionDate(rest.to_date),
    total_days: rest.total_days != null ? Number(rest.total_days) : 1,
    team_employee_ids: parsedTeamIds,
    team_members: parsedTeamIds,
    employees: emp ?? undefined,
    assigned_by_employee: by ?? undefined,
  };
}

export async function loadMission(id: string) {
  if (!uuidSchema.safeParse(id).success) throw new ValidationError('Invalid mission ID');
  const mission = await prisma.missions.findFirst({
    where: { id, deleted_at: null },
    include: { employees_missions_employee_idToemployees: { select: { id: true, branch_id: true } } },
  });
  if (!mission) throw new NotFoundError('Mission not found');
  const emp = mission.employees_missions_employee_idToemployees;
  return { mission, owner: { employeeId: emp.id, branchId: emp.branch_id } };
}
