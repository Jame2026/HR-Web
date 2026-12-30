import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { analyticsController } from '../controllers/analytics.controller.js';
import { attendanceSummaryReport } from '../controllers/attendance-summary.controller.js';
import { attendanceRecords } from '../controllers/attendance-records.controller.js';
import { attendanceSchedules } from '../controllers/attendance-schedules.controller.js';

const router = Router();
router.use(authenticate);
router.get('/report-filters', (req, res, next) => analyticsController.getReportFilters(req, res, next));
router.get('/attendance-records', (req, res, next) => analyticsController.getAttendanceReportRows(req, res, next));
router.get('/report-expenses', (req, res, next) => analyticsController.getExpenseReportRows(req, res, next));
router.get('/report-candidates', (req, res, next) => analyticsController.getCandidateReportRows(req, res, next));
router.get('/report-leaves', (req, res, next) => analyticsController.getLeaveReportRows(req, res, next));
router.get('/report-payroll', (req, res, next) => analyticsController.getPayrollReportRows(req, res, next));
router.get('/report-headcount', (req, res, next) => analyticsController.getHeadcountReportRows(req, res, next));
router.get('/report-onboarding', (req, res, next) => analyticsController.getOnboardingReportRows(req, res, next));
router.get('/report-onboarding-tasks', (req, res, next) => analyticsController.getOnboardingTaskReportRows(req, res, next));
router.get('/report-work-logs', (req, res, next) => analyticsController.getWorkLogReportRows(req, res, next));
router.get('/reports/attendance-summary', attendanceSummaryReport);
router.get('/reports/attendance-records', attendanceRecords);
router.get('/reports/attendance-schedules', attendanceSchedules);
router.get('/branch', (req, res, next) => analyticsController.getBranchAnalytics(req, res, next));

export const analyticsRoutes = router;
