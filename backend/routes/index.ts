import { approvalFlowRoutes } from '../modules/approval-flows/approval-flow.routes.js';
import { assetAssignmentRoutes } from '../modules/it-management/assets/routes/asset-assignments.routes.js';
import { assetReturnRoutes } from '../modules/it-management/assets/routes/asset-returns.routes.js';
import { assetTransferRoutes } from '../modules/it-management/assets/routes/asset-transfers.routes.js';
import { Router } from 'express';
import { authRoutes } from '../modules/auth/index.js';
import { employeeRoutes } from '../modules/employees/index.js';
import { attendanceRoutes, biometricRoutes, holidaysRoutes, terminalRoutes, workingOutsideRoutes } from '../modules/attendance/index.js';
import { leaveRoutes, leaveCarryForwardRoutes } from '../modules/leave/index.js';
import { healthRoutes, settingsRoutes, publicRoutes, auditRoutes, recycleBinRoutes, systemSettingsRoutes, businessDataExportRoutes } from '../modules/system/index.js';
import { referenceRoutes, toolsRoutes } from '../modules/reference-tools/index.js';
import { storageRoutes, documentFolderRoutes, documentRoutes } from '../modules/documents-storage/index.js';
import { telegramRoutes, notificationsRoutes, announcementsRoutes } from '../modules/notifications/index.js';
import { generalApiLimiter } from '../middleware/rate-limit.middleware.js';
import { dashboardRoutes, analyticsRoutes } from '../modules/dashboard-analytics/index.js';
import { onboardingRoutes, offboardingRoutes } from '../modules/employee-lifecycle/index.js';
import { benefitsRoutes, financeRoutes, payrollRoutes, workLogRoutes } from '../modules/payroll-finance/index.js';
import { employeeRelationsRoutes } from '../modules/employee-relations/index.js';
import { recruitmentRoutes } from '../modules/recruitment/index.js';
import { organizationRoutes } from '../modules/organization/index.js';
import { missionsRoutes } from '../modules/missions/index.js';
import { meetingsTrainingRoutes } from '../modules/meetings-training/index.js';
import { itTicketRoutes, itAssetRoutes, itManagementDataRoutes } from '../modules/it-management/index.js';
import { shellRoutes } from './shell.js';

const apiRouter = Router();

// Apply general rate limiting across API
apiRouter.use(generalApiLimiter);

apiRouter.use('/shell', shellRoutes);
apiRouter.use('/approval-flows', approvalFlowRoutes);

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
apiRouter.use('/leave-rollover', leaveCarryForwardRoutes);
apiRouter.use('/holidays', holidaysRoutes);
apiRouter.use('/storage', storageRoutes);
apiRouter.use('/notifications/telegram', telegramRoutes);
apiRouter.use('/notifications', notificationsRoutes);
apiRouter.use('/announcements', announcementsRoutes);
apiRouter.use('/tools', toolsRoutes);
apiRouter.use('/it/tickets', itTicketRoutes);
apiRouter.use('/it/assets/assignments', assetAssignmentRoutes);
apiRouter.use('/it/assets/returns', assetReturnRoutes);
apiRouter.use('/it/assets/transfers', assetTransferRoutes);
apiRouter.use('/it/assets/overview', itManagementDataRoutes);
apiRouter.use('/it/assets', itAssetRoutes);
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
apiRouter.use('/system', businessDataExportRoutes);
apiRouter.use('/recruitment', recruitmentRoutes);
apiRouter.use('/organization', organizationRoutes);
apiRouter.use('/terminal', terminalRoutes);
apiRouter.use('/missions', missionsRoutes);
apiRouter.use('/working-outside', workingOutsideRoutes);
apiRouter.use(meetingsTrainingRoutes);

// Hardware device routes
apiRouter.use('/iclock', biometricRoutes);

// System settings (SMTP test, etc.)
apiRouter.use('/settings/system', systemSettingsRoutes);
apiRouter.use('/settings', settingsRoutes);

export const routes = apiRouter;
