import { Router } from 'express';
import { candidateController } from '../../controllers/candidate.controller.js';

// Mounted inside the authenticated recruitment router. Request handling and
// business logic live in the controller/service layers; this file only maps routes.
const router = Router();

router.get('/candidates/search', candidateController.searchCandidates);
router.get('/candidates/resolve/:id', candidateController.resolveCandidateReference);
router.get('/candidates', candidateController.listCandidates);
router.get('/candidates/documents/for-employee', candidateController.getDocumentsForEmployee);
router.get('/candidates/:id/approval', candidateController.getApproval);
router.put('/candidates/:id/approval', candidateController.saveApproval);
router.get('/jobs/:jobId/approval-context', candidateController.getApprovalContext);
router.post('/candidates', candidateController.createCandidate);
router.get('/candidates/:id', candidateController.getCandidate);
router.patch('/candidates/:id/profile', candidateController.updateCandidateProfile);
router.patch('/candidates/:id/rating', candidateController.updateCandidateRating);
router.get('/candidates/:id/applications', candidateController.listCandidateApplications);
router.post('/candidates/:id/applications', candidateController.createCandidateApplication);
router.post('/candidates/:id/documents', candidateController.appendCandidateDocument);
router.delete('/candidates/:id', candidateController.deleteCandidate);
router.patch('/candidates/:id/resume', candidateController.updateResume);
router.patch('/candidates/:id/documents', candidateController.updateDocuments);
router.patch('/candidates/:id/stage', candidateController.updateStage);
router.get('/hiring-modal-data', candidateController.getHiringModalData);
router.post('/candidates/:id/evaluations', candidateController.recordEvaluation);
router.post('/candidates/:id/interviews', candidateController.createInterview);
router.get('/candidates/:id/interviews', candidateController.getCandidateInterviews);
router.patch('/interviews/:id/feedback', candidateController.saveInterviewFeedback);
router.patch('/interviews/:id', candidateController.updateInterview);
router.delete('/interviews/:id', candidateController.deleteInterview);

export const candidateRoutes = router;
