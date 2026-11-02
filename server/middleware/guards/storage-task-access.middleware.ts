import type { RequestHandler } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { assertRecordAccess, getModuleAccess } from './module-access.middleware.js';
import { NotFoundError, ValidationError } from '../../utils/http-error.js';
import { getStorageScopeSegments } from '../../utils/storage-key.js';

/** Outside-work media is tied to a task and its assigned employee. */
export const storageTaskAccess: RequestHandler = async (req, _res, next) => {
  try {
    const segments = getStorageScopeSegments(req.body.key as string);
    if (segments[0] !== 'outside-work') return next();
    if (!z.string().uuid().safeParse(segments[1]).success || !['in', 'out'].includes(segments[2]) || !segments[3]) {
      throw new ValidationError('Invalid outside-work object key');
    }
    const task = await prisma.tasks.findFirst({
      where: { id: segments[1], deleted_at: null, is_outside_work: true },
      select: { assigned_to: true, assigned_by: true, employees_tasks_assigned_toToemployees: { select: { branch_id: true } } },
    });
    if (!task) throw new NotFoundError('Outside-work task not found');
    const access = await getModuleAccess(req, 'tasks');
    const branchId = task.employees_tasks_assigned_toToemployees.branch_id;
    const read = req.path === '/download-url';
    if (read && access.employeeId && task.assigned_by === access.employeeId) return next();
    if (read) {
      const assignment = await prisma.user_role_assignments.findFirst({
        where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
        select: { app_roles: { select: { branch_id: true, task_view_all_employees: true, task_view_own_branch: true } } },
        orderBy: { updated_at: 'desc' },
      });
      const role = assignment?.app_roles;
      if (role && ((role.task_view_all_employees && !role.branch_id) ||
        ((role.task_view_all_employees || role.task_view_own_branch) && access.branchId && branchId === access.branchId))) return next();
    }
    assertRecordAccess(access, { employeeId: task.assigned_to, branchId });
    return next();
  } catch (error) { return next(error); }
};
