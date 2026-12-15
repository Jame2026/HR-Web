import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { recordRouter, type RecordConfig } from '../../../routes/record-router.js';
import { getOnboardingRequirementsController, saveOnboardingRequirementsController, startOnboardingController } from '../controllers/onboarding.controller.js';
import { onboardingReadController } from '../controllers/onboarding-read.controller.js';

/** Onboarding documents: new hires may upload their own, but only HR marks them complete. */
export const onboardingDocumentConfig: RecordConfig = {
  model: 'onboarding_documents', module: 'onboarding', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  selfFields: ['file_url', 'file_name', 'uploaded_at', 'status', 'notes'], selfCreate: true,
  selfCreateFields: ['onboarding_request_id', 'document_name', 'document_type', 'stage', 'file_url', 'file_name', 'uploaded_at', 'status', 'notes'],
  selfValues: { status: ['pending'] },
  sameOwnerLinks: [{ column: 'onboarding_request_id', model: 'onboarding_requests', employeeColumn: 'employee_id' }],
  storageUrlFields: ['file_url'],
  softDelete: true, filters: ['employee_id', 'onboarding_request_id', 'status', 'stage', 'document_type'], orderBy: [{ created_at: 'asc' }],
};

/** Checklist tasks: an employee may complete tasks assigned to them; the server records who did. */
export const onboardingChecklistTaskConfig: RecordConfig = {
  model: 'onboarding_checklist_tasks', module: 'onboarding-checklist', auditModule: 'onboarding', ownerPath: ['onboarding_requests', 'employees'],
  ownerColumn: 'onboarding_request_id', ownerModel: 'onboarding_requests', ownerModelPath: ['employees'],
  selfFields: ['completed', 'completed_at', 'completed_by'],
  selfRowAllowed: (task, employeeId) => task.assigned_to === employeeId,
  selfActorField: 'completed_by',
  softDelete: true, filters: ['onboarding_request_id', 'task_name', 'category', 'assigned_to', 'assigned_to_role'], orderBy: [{ sort_order: 'asc' }],
};

const onboarding = Router();
onboarding.use(authenticate);
onboarding.get('/requests/:id/requirements', getOnboardingRequirementsController);
onboarding.put('/requests/:id/requirements', saveOnboardingRequirementsController);
onboarding.get('/requests/:id/activity', onboardingReadController.activity);
onboarding.get('/requests/candidate-files', onboardingReadController.candidateFiles);
onboarding.post('/start', startOnboardingController);

onboarding.use('/requests', recordRouter({
  model: 'onboarding_requests', module: 'onboarding', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  softDelete: true, filters: ['employee_id', 'status', 'stage'], orderBy: [{ created_at: 'desc' }],
  employeeExtraFields: ['candidate_code', 'candidate_id', 'location', 'resume_url', 'resume_name', 'phone', 'join_date', 'start_date', 'position'],
}));
onboarding.use('/documents', recordRouter(onboardingDocumentConfig));
onboarding.use('/checklist-tasks', recordRouter(onboardingChecklistTaskConfig));

const offboarding = Router();
offboarding.use(authenticate);
offboarding.use('/requests', recordRouter({
  model: 'offboarding_requests', module: 'offboard', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  allowDelete: false, filters: ['employee_id', 'status'], orderBy: [{ created_at: 'desc' }],
  employeeExtraFields: ['candidate_code', 'candidate_id', 'location', 'resume_url', 'resume_name', 'phone', 'join_date', 'start_date', 'position'],
}));
offboarding.use('/tasks', recordRouter({
  model: 'offboarding_tasks', module: 'offboard', ownerPath: ['offboarding_requests', 'employees'],
  ownerColumn: 'offboarding_id', ownerModel: 'offboarding_requests', ownerModelPath: ['employees'],
  allowDelete: false, filters: ['offboarding_id', 'status', 'type'], orderBy: [{ created_at: 'asc' }],
}));

export const onboardingRoutes = onboarding;
export const offboardingRoutes = offboarding;
