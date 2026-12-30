import { prisma } from '../../../config/database.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

export async function assertSelfEnrollableCourse(data: Record<string, unknown>, owner: { employeeId: string; branchId: string | null }) {
  const courseId = data.course_id;
  if (typeof courseId !== 'string') throw new ValidationError('course_id is required');
  const course = await prisma.training_courses.findFirst({ where: { id: courseId, deleted_at: null }, select: { status: true, branch_id: true } });
  if (!course) throw new ValidationError('course_id does not exist');
  if (course.status !== 'active') throw new ForbiddenError('This course is not open for enrollment');
  if (course.branch_id && course.branch_id !== owner.branchId) throw new ForbiddenError('This course belongs to a different branch');
}

/** A branch course only takes employees of that branch, whoever enrolls them. */
export async function assertEnrollmentInCourseBranch(data: Record<string, unknown>, owner: { branchId: string | null }) {
  const courseId = data.course_id;
  if (typeof courseId !== 'string') throw new ValidationError('course_id is required');
  const course = await prisma.training_courses.findFirst({ where: { id: courseId, deleted_at: null }, select: { branch_id: true } });
  if (!course) throw new ValidationError('course_id does not exist');
  if (course.branch_id && course.branch_id !== owner.branchId) throw new ForbiddenError('This employee is not in the course\'s branch');
}
