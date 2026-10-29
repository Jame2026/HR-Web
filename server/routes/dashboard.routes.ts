import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { prisma } from '../config/database.js';

const router = Router();
router.use(authenticate);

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
