/**
 * Tables the Recycle Bin can list, restore and permanently delete, and who may touch each one.
 * Pure configuration plus the scope rule; the router in routes/recycle-bin.routes.ts runs the queries.
 * - `module`: the module key the caller needs (module + branch rule, see module-access-policy.ts).
 * - `branchWhere`: Prisma `where` that limits rows to one branch.
 * - `scope: 'global'`: tables that are not branch data (accounts, reset requests, branches themselves);
 *   only global admins see them.
 */
import type { ModuleAccess } from '../../../../services/module-access-policy.js';

export interface BinTable {
  module: string;
  scope?: 'global';
  branchWhere?: (branchId: string) => Record<string, unknown>;
  /** Unrestricted callers filtering by branch also see company-wide rows (branch_id null). */
  includeCompanyWide?: boolean;
  /** Prisma `select` for the list; must include id, deleted_at, and deleted_by unless noDeletedBy. */
  select: Record<string, unknown>;
  /** The table has no deleted_by column; who deleted the row is only in the audit log. */
  noDeletedBy?: boolean;
  bigintId?: boolean;
}

const base = { id: true, deleted_at: true, deleted_by: true };
const person = { select: { id: true, first_name: true, last_name: true, branch_id: true } };
const byBranch = (branchId: string) => ({ branch_id: branchId });
const byEmployeeBranch = (relation: string) => (branchId: string) => ({ [relation]: { branch_id: branchId } });

export const BIN_TABLES: Record<string, BinTable> = {
  branches: { module: 'branches', scope: 'global', select: { ...base, name: true, location: true, manager_name: true, status: true } },
  disciplinary_records: { module: 'disciplinary', branchWhere: byBranch, select: { ...base, title: true, severity: true, branch_id: true, employee_id: true } },
  documents: { module: 'documents', branchWhere: byBranch, select: { ...base, title: true, category: true, file_url: true, branch_id: true } },
  announcements: { module: 'announcements', branchWhere: byBranch, includeCompanyWide: true, select: { ...base, title: true, category: true, branch_id: true } },
  it_assets: { module: 'it-management', branchWhere: byBranch, select: { ...base, name: true, asset_tag: true, branch_id: true, employee_id: true } },
  it_tickets: { module: 'it-management', branchWhere: byBranch, select: { ...base, title: true, category: true, branch_id: true } },
  expense_records: { module: 'finance', branchWhere: byBranch, select: { ...base, category: true, amount: true, description: true, branch_id: true } },
  job_postings: { module: 'hire', branchWhere: byBranch, select: { ...base, title: true, department: true, branch_id: true } },
  candidates: {
    module: 'hire', branchWhere: (b) => ({ job_postings: { branch_id: b } }),
    select: { ...base, full_name: true, stage: true, job_postings: { select: { title: true, branch_id: true } } },
  },
  interviews: {
    module: 'hire', branchWhere: (b) => ({ candidates: { job_postings: { branch_id: b } } }),
    select: { ...base, scheduled_at: true },
  },
  offer_letters: {
    module: 'hire', branchWhere: byBranch,
    select: { ...base, offer_number: true, candidate_name: true, job_title: true, department: true, status: true, branch_id: true },
  },
  hiring_requests: { module: 'hire', branchWhere: byBranch, select: { ...base, requisition_id: true, title: true, department: true, status: true, branch_id: true } },
  training_courses: { module: 'training', branchWhere: byBranch, includeCompanyWide: true, select: { ...base, title: true, category: true, branch_id: true } },
  training_enrollments: {
    module: 'training', branchWhere: byEmployeeBranch('employees'),
    select: { ...base, status: true, training_courses: { select: { title: true } }, employees: person },
  },
  room_bookings: { module: 'meeting-rooms', branchWhere: (b) => ({ meeting_rooms: { branch_id: b } }), select: { ...base, title: true, date: true } },
  onboarding_requests: { module: 'onboarding', branchWhere: byEmployeeBranch('employees'), select: { ...base, stage: true, status: true, employees: person } },
  onboarding_checklist_tasks: {
    module: 'onboarding-checklist', branchWhere: (b) => ({ onboarding_requests: { employees: { branch_id: b } } }),
    select: { ...base, task_name: true, category: true },
  },
  onboarding_documents: { module: 'onboarding', branchWhere: byEmployeeBranch('employees'), select: { ...base, document_name: true, document_type: true } },
  employees: {
    module: 'employees', branchWhere: byBranch,
    select: { ...base, first_name: true, last_name: true, email: true, role: true, department: true, branch_id: true },
  },
  attendance_records: { module: 'attendance', branchWhere: byEmployeeBranch('employees'), select: { ...base, date: true, status: true, employees: person } },
  shifts: {
    module: 'shifts', branchWhere: byBranch,
    select: { ...base, name: true, department: true, shift_date: true, start_time: true, end_time: true, branch_id: true },
  },
  shift_assignments: { module: 'shifts', branchWhere: byEmployeeBranch('employees'), select: { ...base, status: true, employees: person } },
  leave_requests: {
    module: 'leave', branchWhere: byEmployeeBranch('employees'),
    select: { ...base, leave_type: true, start_date: true, end_date: true, days: true, employees: person },
  },
  // Filed under the mission's own branch, which may differ from the employee's for cross-BU missions.
  missions: {
    module: 'missions', branchWhere: byBranch,
    select: {
      ...base, title: true, mission_type: true, from_date: true, to_date: true, status: true, branch_id: true,
      employees_missions_employee_idToemployees: person,
    },
  },
  // Deleted with a reason from the Time Request list; status and approval are kept, so a restore brings it back as it was.
  time_requests: {
    module: 'attendance', branchWhere: byBranch, noDeletedBy: true,
    select: {
      id: true, deleted_at: true, date: true, request_type: true, requested_time_in: true, requested_time_out: true,
      reason: true, status: true, branch_id: true, employees_time_requests_employee_idToemployees: person,
    },
  },
  // Other people's work logs: HR (employees module), not just self-service.
  work_logs: { module: 'employees', branchWhere: byEmployeeBranch('employees'), select: { ...base, activity: true, log_date: true } },
  user_role_assignments: {
    module: 'settings', scope: 'global', bigintId: true,
    select: { ...base, email: true, display_name: true, app_roles: { select: { name: true } } },
  },
  password_reset_requests: { module: 'settings', scope: 'global', select: { ...base, email: true, status: true, requested_at: true } },
};

export const isBinTable = (table: string): table is keyof typeof BIN_TABLES => Object.hasOwn(BIN_TABLES, table);

/**
 * Prisma `where` for soft-deleted rows of `table` the caller may see, or null when they may see none.
 * `requestedBranch` is the UI's branch filter; a branch-bound caller is always held to their own branch.
 */
export function binScopeWhere(table: BinTable, access: ModuleAccess, requestedBranch?: string | null): Record<string, unknown> | null {
  if (!access.hasModule) return null;
  const deleted = { deleted_at: { not: null } };
  if (table.scope === 'global') return access.global ? deleted : null;
  if (!table.branchWhere) return null;
  const branch = access.branchId ?? requestedBranch ?? null;
  if (!branch) return deleted;
  const own = table.branchWhere(branch);
  // Company-wide rows are visible only to callers without a branch limit.
  const scoped = table.includeCompanyWide && !access.branchId ? { OR: [own, { branch_id: null }] } : own;
  return { AND: [deleted, scoped] };
}

/**
 * Permanent delete: global admins anywhere; branch admins (role marked admin for one branch) inside their branch.
 * Ordinary module holders may restore but not destroy.
 */
export function canPurge(access: ModuleAccess, table: BinTable, callerIsBranchAdmin: boolean): boolean {
  if (access.global) return true;
  if (table.scope === 'global') return false;
  return access.hasModule && Boolean(access.branchId) && callerIsBranchAdmin;
}
