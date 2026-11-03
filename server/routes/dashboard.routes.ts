import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { prisma } from '../config/database.js';

const router = Router();
router.use(authenticate);

// Self-service home data is loaded through the API so the browser never queries
// Supabase tables directly. The employee identity comes from the authenticated token.
router.get('/me', async (req, res, next) => {
  try {
    const employeeId = req.user?.employeeId;
    if (!employeeId) return res.json({ success: true, data: { employee: null, leaveRequests: [], attendance: null, announcements: [] } });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const employee = await prisma.employees.findFirst({
        where: { id: employeeId, deleted_at: null },
        select: { id: true, first_name: true, last_name: true, display_name: true, full_name: true, role: true, department: true, avatar_url: true, branch_id: true, branches: { select: { name: true } } },
      });
    const [leaveRequests, attendance, announcements] = await Promise.all([
      prisma.leave_requests.findMany({
        where: { employee_id: employeeId, deleted_at: null },
        orderBy: { created_at: 'desc' }, take: 5,
        select: { id: true, leave_type: true, start_date: true, end_date: true, status: true },
      }),
      prisma.attendance_records.findFirst({
        where: { employee_id: employeeId, deleted_at: null, date: { gte: today, lt: tomorrow } },
        orderBy: { created_at: 'desc' }, select: { status: true },
      }),
      prisma.announcements.findMany({
        where: { deleted_at: null, OR: [...(employee?.branch_id ? [{ branch_id: employee.branch_id }] : []), { branch_id: null }] },
        orderBy: [{ pinned: 'desc' }, { published_at: 'desc' }], take: 3,
        select: { id: true, title: true, content: true },
      }),
    ]);
    return res.json({ success: true, data: { employee, leaveRequests, attendance, announcements } });
  } catch (err) { next(err); }
});

router.get('/company', async (req, res, next) => {
  try {
    const branchId = String(req.query.branchId || '');
    const from = new Date(String(req.query.from || new Date().toISOString().slice(0, 10)));
    const to = new Date(String(req.query.to || new Date().toISOString().slice(0, 10)));
    if (!branchId) return res.status(400).json({ error: { code: 'BRANCH_REQUIRED', message: 'branchId is required' } });
    const [branches, employees, onboarding, leaveRequests, notifications, jobs, candidates, announcements, attendance, training, disciplinary, offboarding] = await Promise.all([
      prisma.branches.findMany({ where: { id: branchId, deleted_at: null }, select: { id: true, name: true } }),
      prisma.employees.findMany({ where: { deleted_at: null, branch_id: branchId }, select: { id: true, first_name: true, last_name: true, department: true, status: true, join_date: true, branch_id: true, branches: { select: { name: true } } } }),
      prisma.onboarding_requests.findMany({ where: { deleted_at: null, status: { not: 'completed' }, employees: { branch_id: branchId } }, orderBy: { created_at: 'desc' } }),
      prisma.leave_requests.findMany({ where: { deleted_at: null, start_date: { lte: to }, end_date: { gte: from }, employees: { branch_id: branchId } }, orderBy: { created_at: 'desc' }, take: 200, include: { employees: { select: { id: true, first_name: true, last_name: true, role: true, department: true, branch_id: true } } } }),
      prisma.notifications.findMany({ where: { is_read: false, OR: [{ recipient_user_id: null }, { recipient_user_id: req.user?.id }], AND: [{ OR: [{ branch_id: null }, { branch_id: branchId }] }] }, select: { id: true }, take: 3 }),
      prisma.job_postings.findMany({ where: { deleted_at: null, branch_id: branchId }, select: { id: true, title: true, status: true, department: true, location: true, salary_min: true, branch_id: true } }),
      prisma.candidates.findMany({ where: { deleted_at: null }, select: { id: true, stage: true, full_name: true, applied_at: true, job_posting_id: true, job_postings: { select: { branch_id: true } } } }),
      prisma.announcements.findMany({ where: { deleted_at: null, OR: [{ branch_id: branchId }, { branch_id: null }] }, orderBy: [{ pinned: 'desc' }, { published_at: 'desc' }], take: 4, select: { id: true, title: true, content: true, category: true, pinned: true, published_at: true, author_name: true, branch_id: true } }),
      prisma.attendance_records.findMany({ where: { deleted_at: null, date: { gte: from, lte: to }, employees: { branch_id: branchId } }, take: 5000, select: { id: true, employee_id: true, status: true, date: true, hours_worked: true, employees: { select: { branch_id: true } } } }),
      prisma.training_enrollments.findMany({ where: { employees: { branch_id: branchId } }, select: { status: true, employee_id: true, employees: { select: { branch_id: true } } } }),
      prisma.disciplinary_records.findMany({ where: { deleted_at: null, OR: [{ branch_id: branchId }, { branch_id: null }] }, select: { status: true, branch_id: true } }),
      prisma.offboarding_requests.findMany({ select: { last_day: true, created_at: true, employees: { select: { branch_id: true } } } }),
    ]);
    return res.json({ success: true, data: { branches, employees, onboarding, leaveRequests, notifications, jobs, candidates, announcements, attendance, training, disciplinary, offboarding } });
  } catch (err) { next(err); }
});

export const dashboardRoutes = router;
