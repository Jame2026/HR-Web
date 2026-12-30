import { prisma } from '../../../../config/database.js';
import { ForbiddenError } from '../../../../utils/http-error.js';
import type { EligibleStaff, EnrollInput, EnrollResult } from '../training.types.js';
import { canEnrollCourse, canManageCourse, isoDate } from '../training-rules.js';
import { findVisibleCourse, fullName, LIVE_ENROLLMENTS, type TrainingCaller, type TrainingDb } from './training.service.js';

const ELIGIBLE_STATUSES = ['active', 'probation', 'onboarding'];

export function createTrainingEnrollmentService(db: TrainingDb = prisma) {
  async function manageableCourse(client: Pick<TrainingDb, 'training_courses'>, access: TrainingCaller, id: string) {
    const course = await findVisibleCourse(client, access, id);
    if (!canEnrollCourse(access, course.branch_id)) throw new ForbiddenError('You cannot manage learners of this course');
    return course;
  }

  /** Staff who may join: employed, inside the course's branch and inside the caller's branch. */
  function eligibleWhere(access: TrainingCaller, courseBranchId: string | null) {
    const branches = [courseBranchId, access.global ? null : access.branchId].filter((branch): branch is string => Boolean(branch));
    return { deleted_at: null, status: { in: ELIGIBLE_STATUSES }, AND: branches.map((branch_id) => ({ branch_id })) };
  }

  return {
    async eligible(access: TrainingCaller, courseId: string): Promise<EligibleStaff> {
      const course = await manageableCourse(db, access, courseId);
      const enrolled = course.training_enrollments.map((row) => row.employee_id);
      const staff = await db.employees.findMany({
        where: { ...eligibleWhere(access, course.branch_id), id: { notIn: enrolled } },
        select: { id: true, first_name: true, last_name: true, department: true, branches: { select: { name: true } } },
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
      });
      // On a company-wide course a branch manager only hears about their own staff.
      const alreadyEnrolled = access.global || course.branch_id ? enrolled.length : (await db.training_enrollments.findMany({
        where: { ...LIVE_ENROLLMENTS, course_id: course.id, employees: { deleted_at: null, branch_id: access.branchId } },
        select: { id: true },
      })).length;
      return {
        alreadyEnrolled,
        staff: staff.map((row) => ({ id: row.id, name: fullName(row), department: row.department, branch: row.branches?.name ?? null })),
      };
    },

    async enroll(access: TrainingCaller, courseId: string, input: EnrollInput): Promise<EnrollResult & { branchId: string | null }> {
      const ids = [...new Set(input.employeeIds)];
      return db.$transaction(async (tx) => {
        // Course edits take the same lock, so access and eligibility hold until the rows are inserted.
        await tx.$queryRaw`SELECT id FROM public.training_courses WHERE id = ${courseId}::uuid FOR UPDATE`;
        const course = await manageableCourse(tx, access, courseId);
        const eligible = await tx.employees.findMany({ where: { ...eligibleWhere(access, course.branch_id), id: { in: ids } }, select: { id: true } });
        if (eligible.length !== ids.length) throw new ForbiddenError('Some employees cannot be enrolled in this course; reload the staff list');

        const finishBy = input.finishBy ?? isoDate(course.finish_by);
        const dueDate = finishBy ? new Date(`${finishBy}T00:00:00.000Z`) : null;
        const result = (enrolled: number) => ({ enrolled, skipped: ids.length - enrolled, branchId: course.branch_id });
        // The course-wide date is a course field: only those who may edit the course set it.
        if (input.finishBy && canManageCourse(access, course.branch_id)) await tx.training_courses.updateMany({ where: { id: course.id, finish_by: null }, data: { finish_by: dueDate } });
        // A dropped enrollment still occupies the (course, employee) slot, so it is revived, not duplicated.
        const revived = await tx.training_enrollments.updateMany({
          where: { course_id: course.id, employee_id: { in: ids }, deleted_at: null, status: 'dropped' },
          data: { status: 'enrolled', due_date: dueDate, enrolled_at: new Date() },
        });
        const existing = await tx.training_enrollments.findMany({ where: { course_id: course.id, employee_id: { in: ids }, deleted_at: null }, select: { employee_id: true } });
        const taken = new Set(existing.map((row) => row.employee_id));
        const fresh = ids.filter((id) => !taken.has(id));
        if (!fresh.length) return result(revived.count);
        // skipDuplicates covers a concurrent enrollment hitting the unique index.
        const created = await tx.training_enrollments.createMany({
          data: fresh.map((employee_id) => ({ course_id: course.id, employee_id, due_date: dueDate })),
          skipDuplicates: true,
        });
        return result(revived.count + created.count);
      });
    },
  };
}

export const trainingEnrollmentService = createTrainingEnrollmentService();
