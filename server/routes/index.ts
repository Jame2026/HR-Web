import { Router } from 'express';
import { authRoutes } from './auth/auth.routes.js';
import { employeeRoutes } from './employees/employee.routes.js';
import { attendanceRoutes } from './attendance/attendance.routes.js';
import { leaveRoutes } from './leave/leave.routes.js';
import { biometricRoutes } from './attendance/biometric.routes.js';
import { healthRoutes } from './health/health.routes.js';
import { settingsRoutes } from './system/settings.routes.js';
import { publicRoutes } from './system/public.routes.js';
import { referenceRoutes } from './system/reference.routes.js';
import { holidaysRoutes } from './attendance/holidays.routes.js';
import { storageRoutes } from './documents/storage.routes.js';
import { telegramRoutes } from './system/telegram.routes.js';
import { notificationsRoutes } from './system/notifications.routes.js';
import { generalApiLimiter } from '../middleware/rate-limit.middleware.js';
import { dashboardRoutes } from './dashboard/dashboard.routes.js';
import { analyticsRoutes } from './dashboard/analytics.routes.js';
import { onboardingRoutes, offboardingRoutes } from './onboarding/onboarding.routes.js';
import { benefitsRoutes, financeRoutes, payrollRoutes, workLogRoutes } from './payroll/payroll-finance.routes.js';
import { employeeRelationsRoutes } from './employees/employee-relations.routes.js';
import { auditRoutes } from './system/audit.routes.js';
import { recycleBinRoutes } from './system/recycle-bin.routes.js';
import { systemSettingsRoutes } from './system/system-settings.routes.js';
import { recruitmentRoutes } from './recruitment/recruitment.routes.js';
import { organizationRoutes } from './organization/organization.routes.js';
import { terminalRoutes } from './attendance/terminal.routes.js';
import { missionsRoutes } from './missions/missions.routes.js';
import { workingOutsideRoutes } from './attendance/working-outside.routes.js';
import { taskRoutes } from './missions/tasks.routes.js';
import { trainingRoomRoutes } from './training/training-room.routes.js';
import { announcementsRoutes } from './system/announcements.routes.js';
import { toolsRoutes } from './system/tools.routes.js';
import { itTicketRoutes } from './it-management/it-ticket.routes.js';
import { itAssetRoutes } from './it-management/it-asset.routes.js';
import { itManagementDataRoutes } from './it-management/it-management-data.routes.js';
import { documentFolderRoutes } from './documents/document-folder.routes.js';
import { documentRoutes } from './documents/documents.routes.js';

const apiRouter = Router();

// Apply general rate limiting across API
apiRouter.use(generalApiLimiter);

// Health check endpoints (/api/v1/health & /api/v1/health/ready)
apiRouter.use('/health', healthRoutes);

// Public Endpoints
apiRouter.use('/public', publicRoutes);

// Auth & Access Management
apiRouter.use('/auth', authRoutes);

// Master & Reference Data (Cached)
apiRouter.use('/reference', referenceRoutes);

// Domain REST API v1 routes
apiRouter.use('/employees', employeeRoutes);
apiRouter.use('/attendance', attendanceRoutes);
apiRouter.use('/leaves', leaveRoutes);
apiRouter.use('/holidays', holidaysRoutes);
apiRouter.use('/storage', storageRoutes);
apiRouter.use('/notifications/telegram', telegramRoutes);
apiRouter.use('/notifications', notificationsRoutes);
apiRouter.use('/announcements', announcementsRoutes);
apiRouter.use('/tools', toolsRoutes);
apiRouter.use('/it/tickets', itTicketRoutes);
apiRouter.use('/it/assets', itAssetRoutes);
apiRouter.use('/it/management-data', itManagementDataRoutes);
apiRouter.use('/document-folders', documentFolderRoutes);
apiRouter.use('/documents', documentRoutes);
apiRouter.use('/dashboard', dashboardRoutes);
apiRouter.use('/analytics', analyticsRoutes);
apiRouter.use('/onboarding', onboardingRoutes);
apiRouter.use('/offboarding', offboardingRoutes);
apiRouter.use('/payroll', payrollRoutes);
apiRouter.use('/finance', financeRoutes);
apiRouter.use('/benefits', benefitsRoutes);
apiRouter.use('/work-logs', workLogRoutes);
apiRouter.use('/hr', employeeRelationsRoutes);
apiRouter.use('/audit-logs', auditRoutes);
apiRouter.use('/recycle-bin', recycleBinRoutes);
apiRouter.use('/recruitment', recruitmentRoutes);
apiRouter.use('/organization', organizationRoutes);
apiRouter.use('/terminal', terminalRoutes);
apiRouter.use('/missions', missionsRoutes);
apiRouter.use('/working-outside', workingOutsideRoutes);
apiRouter.use('/tasks', taskRoutes);
apiRouter.use(trainingRoomRoutes);

// Hardware device routes
apiRouter.use('/iclock', biometricRoutes);

// System settings (SMTP test, etc.)
apiRouter.use('/settings/system', systemSettingsRoutes);
apiRouter.use('/settings', settingsRoutes);

export const routes = apiRouter;
