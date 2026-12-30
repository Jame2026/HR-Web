/** Pure business rules of the Training module (no I/O). */
export interface TrainingAccess { global: boolean; hasModule: boolean; branchId: string | null }

export interface EnrollmentFacts {
  employee_id: string;
  status: string;
  progress: number;
  certificate_issued: boolean | null;
  due_date: Date | null;
  deleted_at?: Date | null;
}

export type LearnerStatus = 'not_started' | 'in_progress' | 'finished';

/** Company-wide (null branch) or the caller's own branch; global callers see everything. */
export function canSeeCourse(access: TrainingAccess, courseBranchId: string | null): boolean {
  return access.global || courseBranchId === null || courseBranchId === access.branchId;
}

/** Write access. Company-wide courses can only be written by global callers. */
export function canManageCourse(access: TrainingAccess, courseBranchId: string | null): boolean {
  if (access.global) return true;
  return access.hasModule && courseBranchId !== null && access.branchId === courseBranchId;
}

/** Enrolling: like managing, plus company-wide courses for branch managers (limited to their own staff). */
export function canEnrollCourse(access: TrainingAccess, courseBranchId: string | null): boolean {
  if (access.global) return true;
  return access.hasModule && access.branchId !== null && (courseBranchId === null || courseBranchId === access.branchId);
}

/** Prisma `where` fragment for courses. A requested branch only narrows the list for global callers. */
export function courseScopeWhere(access: TrainingAccess, requestedBranchId?: string): Record<string, unknown> {
  const branchId = access.global ? requestedBranchId : access.branchId;
  if (access.global && !branchId) return {};
  return { OR: [{ branch_id: null }, ...(branchId ? [{ branch_id: branchId }] : [])] };
}

/** Dropped and soft-deleted enrollments do not count anywhere. */
export function isLiveEnrollment(row: EnrollmentFacts): boolean {
  return !row.deleted_at && row.status !== 'dropped';
}

export function learnerStatus(row: Pick<EnrollmentFacts, 'status' | 'progress'>): LearnerStatus {
  if (row.status === 'completed') return 'finished';
  return row.status === 'in_progress' || row.progress > 0 ? 'in_progress' : 'not_started';
}

const average = (rows: EnrollmentFacts[]) => rows.length
  ? Math.round(rows.reduce((sum, row) => sum + Math.min(100, Math.max(0, row.progress)), 0) / rows.length)
  : 0;

export const isoDate = (value: Date | null | undefined): string | null => value ? value.toISOString().slice(0, 10) : null;

export function summarizeCourse(rows: EnrollmentFacts[], courseFinishBy: Date | null) {
  const live = rows.filter(isLiveEnrollment);
  const breakdown = { finished: 0, inProgress: 0, notStarted: 0 };
  const keys = { finished: 'finished', in_progress: 'inProgress', not_started: 'notStarted' } as const;
  for (const row of live) breakdown[keys[learnerStatus(row)]] += 1;
  const dueDates = live.filter((row) => learnerStatus(row) !== 'finished' && row.due_date).map((row) => row.due_date!.getTime());
  return {
    enrolled: live.length,
    unfinished: live.length - breakdown.finished,
    progress: average(live),
    completed: live.length > 0 && breakdown.finished === live.length,
    finishBy: isoDate(courseFinishBy ?? (dueDates.length ? new Date(Math.min(...dueDates)) : null)),
    breakdown,
  };
}

export function catalogStats(rows: EnrollmentFacts[]) {
  const live = rows.filter(isLiveEnrollment);
  return {
    activeLearners: new Set(live.filter((row) => learnerStatus(row) !== 'finished').map((row) => row.employee_id)).size,
    completions: live.filter((row) => learnerStatus(row) === 'finished').length,
    certificates: live.filter((row) => row.certificate_issued).length,
    averageProgress: average(live),
  };
}

const SCHEDULE_META = /<!--SCHEDULE_META:[\s\S]*?-->/g;

export function stripScheduleMeta(description: string | null | undefined): string {
  return (description ?? '').replace(SCHEDULE_META, '').trim();
}

/** New visible text for a course, keeping the hidden schedule comment of the stored description. */
export function replaceDescription(stored: string | null | undefined, next: string | null | undefined): string {
  return [stripScheduleMeta(next), ...(stored?.match(SCHEDULE_META) ?? [])].filter(Boolean).join('\n');
}
