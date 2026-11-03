import { Router, type Request } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { recordRouter } from './record-router.js';
import { getOnboardingRequirementsController, saveOnboardingRequirementsController, startOnboardingController } from '../controllers/onboarding.controller.js';
import { onboardingReadController } from '../controllers/onboarding-read.controller.js';

/** Onboarding requests, documents and checklist tasks ('onboarding' / 'onboarding-checklist' modules). */
const onboarding = Router();
onboarding.use(authenticate);
onboarding.get('/requests/:id/requirements', getOnboardingRequirementsController);
onboarding.put('/requests/:id/requirements', saveOnboardingRequirementsController);
/** Audit trail of one onboarding request, for anyone who may see that request. */
onboarding.get('/requests/:id/activity', onboardingReadController.activity);

/**
 * Candidate files (documents, CV) behind each onboarding request, keyed by request id. Only requests the
 * caller may see; the employee is matched to their candidate by candidate_id, then candidate_code, then email.
 */
onboarding.get('/requests/candidate-files', onboardingReadController.candidateFiles);

onboarding.post('/start', startOnboardingController);

onboarding.use('/requests', recordRouter({
  model: 'onboarding_requests', module: 'onboarding', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  softDelete: true, filters: ['employee_id', 'status', 'stage'], orderBy: [{ created_at: 'desc' }],
  employeeExtraFields: ['candidate_code', 'candidate_id', 'location', 'resume_url', 'resume_name', 'phone', 'join_date', 'start_date', 'position'],
}));
onboarding.use('/documents', recordRouter({
  model: 'onboarding_documents', module: 'onboarding', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  // New hires upload their own documents.
  selfFields: ['file_url', 'file_name', 'uploaded_at', 'status', 'notes'], selfCreate: true,
  softDelete: true, filters: ['employee_id', 'onboarding_request_id', 'status', 'stage', 'document_type'], orderBy: [{ created_at: 'asc' }],
}));
onboarding.use('/checklist-tasks', recordRouter({
  model: 'onboarding_checklist_tasks', module: 'onboarding-checklist', ownerPath: ['onboarding_requests', 'employees'],
  ownerColumn: 'onboarding_request_id', ownerModel: 'onboarding_requests', ownerModelPath: ['employees'],
  // Employees may complete their own checklist tasks.
  selfFields: ['completed', 'completed_at', 'completed_by'],
  softDelete: true, filters: ['onboarding_request_id', 'task_name', 'category', 'assigned_to', 'assigned_to_role'], orderBy: [{ sort_order: 'asc' }],
}));

/** Offboarding requests and tasks ('offboard' module). */
const offboarding = Router();
offboarding.use(authenticate);
offboarding.use('/requests', recordRouter({
  model: 'offboarding_requests', module: 'offboard', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  // No deleted_at column in the schema: refuse deletes rather than lose the record.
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
