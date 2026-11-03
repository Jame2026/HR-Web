import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { analyticsController } from '../controllers/analytics.controller.js';

const router = Router();
router.use(authenticate);
router.get('/report-filters', (req, res, next) => analyticsController.getReportFilters(req, res, next));
router.get('/attendance-records', (req, res, next) => analyticsController.getAttendanceReportRows(req, res, next));
router.get('/branch', (req, res, next) => analyticsController.getBranchAnalytics(req, res, next));

export const analyticsRoutes = router;
