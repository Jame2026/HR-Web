import { approvalFlowRoutes } from '../modules/approval-flows/index.js';
import { assetAssignmentRoutes } from '../modules/it-management/assets/routes/asset-assignments.routes.js';
import { assetReturnRoutes } from '../modules/it-management/assets/routes/asset-returns.routes.js';
import { assetTransferRoutes } from '../modules/it-management/assets/routes/asset-transfers.routes.js';
import { Router } from 'express';
import { authRoutes } from '../modules/auth/index.js';
import { employeeRoutes } from '../modules/employees/index.js';
import { attendanceRoutes, biometricRoutes, holidaysRoutes, terminalRoutes, workingOutsideRoutes } from '../modules/attendance/index.js';
import { timeRequestRoutes } from '../modules/time-requests/index.js';
import { overtimeRoutes } from '../modules/overtime/index.js';
import { leaveRoutes, leaveCarryForwardRoutes } from '../modules/leave/index.js';
import { healthRoutes, settingsRoutes, publicRoutes, auditRoutes, recycleBinRoutes, systemSettingsRoutes, businessDataExportRoutes } from '../modules/system/index.js';
import { referenceRoutes, toolsRoutes } from '../modules/reference-tools/index.js';
import { storageRoutes, documentFolderRoutes, documentRoutes } from '../modules/documents-storage/index.js';
import { telegramRoutes, notificationsRoutes, announcementsRoutes } from '../modules/notifications/index.js';
import { generalApiLimiter } from '../middleware/rate-limit.middleware.js';
import { authenticate } from '../shared/middleware/auth.middleware.js';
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

apiRouter.use('/health', healthRoutes);

// ZKTeco ADMS hardware endpoints: devices cannot present a JWT. The router verifies the
apiRouter.use('/iclock', biometricRoutes);

// Apply general rate limiting across the remaining API surface.
apiRouter.use(generalApiLimiter);

// Public / self-authenticating endpoints. Anything not listed here belongs in protectedRouter.
apiRouter.use('/public', publicRoutes);
apiRouter.use('/auth', authRoutes);
// Telegram's webhook is public by design (verified via Telegram's secret-token header);
apiRouter.use('/notifications/telegram', telegramRoutes);

// Default-deny: every route mounted on this router requires authentication once, here.
const protectedRouter = Router();
protectedRouter.use(authenticate);

protectedRouter.use('/shell', shellRoutes);
protectedRouter.use('/approval-flows', approvalFlowRoutes);
protectedRouter.use('/reference', referenceRoutes);
protectedRouter.use('/employees', employeeRoutes);
protectedRouter.use('/organization', organizationRoutes);
protectedRouter.use('/onboarding', onboardingRoutes);
protectedRouter.use('/offboarding', offboardingRoutes);
protectedRouter.use('/hr', employeeRelationsRoutes);
protectedRouter.use('/recruitment', recruitmentRoutes);
protectedRouter.use('/attendance/time-requests', timeRequestRoutes);
protectedRouter.use('/attendance', overtimeRoutes);
protectedRouter.use('/attendance', attendanceRoutes);
protectedRouter.use('/terminal', terminalRoutes);
protectedRouter.use('/working-outside', workingOutsideRoutes);
protectedRouter.use('/holidays', holidaysRoutes);
protectedRouter.use('/leaves', leaveRoutes);
protectedRouter.use('/leave-rollover', leaveCarryForwardRoutes);
protectedRouter.use('/missions', missionsRoutes);
protectedRouter.use('/payroll', payrollRoutes);
protectedRouter.use('/finance', financeRoutes);
protectedRouter.use('/benefits', benefitsRoutes);
protectedRouter.use('/work-logs', workLogRoutes);
protectedRouter.use('/storage', storageRoutes);
protectedRouter.use('/document-folders', documentFolderRoutes);
protectedRouter.use('/documents', documentRoutes);
protectedRouter.use('/notifications', notificationsRoutes);
protectedRouter.use('/announcements', announcementsRoutes);
protectedRouter.use('/it/tickets', itTicketRoutes);
protectedRouter.use('/it/assets/assignments', assetAssignmentRoutes);
protectedRouter.use('/it/assets/returns', assetReturnRoutes);
protectedRouter.use('/it/assets/transfers', assetTransferRoutes);
protectedRouter.use('/it/assets/overview', itManagementDataRoutes);
protectedRouter.use('/it/assets', itAssetRoutes);
protectedRouter.use('/dashboard', dashboardRoutes);
protectedRouter.use('/analytics', analyticsRoutes);
protectedRouter.use('/tools', toolsRoutes);
protectedRouter.use('/audit-logs', auditRoutes);
protectedRouter.use('/recycle-bin', recycleBinRoutes);
protectedRouter.use('/system', businessDataExportRoutes);
protectedRouter.use('/settings/system', systemSettingsRoutes);
protectedRouter.use('/settings', settingsRoutes);
// Meeting rooms and training are served only under this prefix.
protectedRouter.use('/meetings-training', meetingsTrainingRoutes);

apiRouter.use(protectedRouter);

export const routes = apiRouter;
