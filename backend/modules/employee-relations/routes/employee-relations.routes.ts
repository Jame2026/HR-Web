import { turnoverReport } from '../controllers/turnover.controller.js';
import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { employeeRelationsController } from '../controllers/employee-relations.controller.js';
import { movementMutationController } from '../controllers/movement-mutation.controller.js';
import { branchRecordRouter, recordRouter } from '../../../routes/record-router.js';
import { hideExitMeta } from '../policies/exit-self-view.js';
import { assertEnrollmentInCourseBranch, assertSelfEnrollableCourse } from '../policies/training-enrollment-policy.js';

const router = Router();
router.use(authenticate);

const employeeOwned = { ownerPath: ['employees'], ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [] as string[], employeeExtraFields: [] as string[] };

router.get('/movements/change-status-types', employeeRelationsController.getMovementChangeStatusTypes);
router.put('/movements/change-status-types', employeeRelationsController.saveMovementChangeStatusTypes);
router.get('/movements/legacy', employeeRelationsController.legacyMovements);

router.get('/movements/correction-preview', movementMutationController.preview);
router.post('/movements/validate', movementMutationController.validateBulk);
router.post('/movements/bulk', movementMutationController.createBulk);
router.get('/movements', movementMutationController.list);
router.get('/movements/:id', movementMutationController.get);
router.post('/movements', movementMutationController.create);
router.put('/movements/:id', movementMutationController.update);
router.delete('/movements/:id', movementMutationController.remove);
router.get('/turnover-rate', turnoverReport);
router.use('/exits', recordRouter({
  model: 'employee_exits', module: 'exit', ...employeeOwned,
  selfHiddenFields: ['is_blacklisted', 'remark'], selfPresent: hideExitMeta, storageUrlFields: ['document_url'],
  filters: ['employee_id', 'status', 'exit_type'], orderBy: [{ created_at: 'desc' }],
}));
router.use('/exit-types', branchRecordRouter({ model: 'exit_types', module: 'exit', publicRead: true, filters: ['status'], orderBy: [{ display_order: 'asc' }] }));
router.use('/exit-reason-types', branchRecordRouter({ model: 'exit_reason_types', module: 'exit', publicRead: true, filters: ['status'], orderBy: [{ display_order: 'asc' }] }));
router.use('/training/courses', branchRecordRouter({
  model: 'training_courses', module: 'training', publicRead: true, branchScopedRead: true, softDelete: true, relations: ['branches'],
  protectedFields: ['cover_image_url'],
  filters: ['branch_id', 'status', 'category'], orderBy: [{ created_at: 'desc' }],
}));
router.use('/training/enrollments', recordRouter({
  model: 'training_enrollments', module: 'training', ...employeeOwned, relations: ['training_courses'],
  selfCreate: true, selfFields: ['progress'],
  selfCreateFields: ['course_id', 'notes'], selfCreateCheck: assertSelfEnrollableCourse,
  linkCheck: { columns: ['course_id', 'employee_id'], check: assertEnrollmentInCourseBranch },
  softDelete: true, filters: ['employee_id', 'course_id', 'status'], orderBy: [{ enrolled_at: 'desc' }],
}));
router.use('/disciplinary/records', recordRouter({
  model: 'disciplinary_records', module: 'disciplinary', ...employeeOwned,
  selfHiddenFields: ['witnesses', 'created_by', 'remark'], storageUrlFields: ['document_url'],
  softDelete: true, filters: ['employee_id', 'status', 'type', 'severity'], orderBy: [{ created_at: 'desc' }],
}));
router.use('/disciplinary/warning-types', branchRecordRouter({ model: 'warning_types', module: 'disciplinary', publicRead: true, filters: ['status'], orderBy: [{ display_order: 'asc' }] }));
router.use('/performance/goals', recordRouter({
  model: 'performance_goals', module: 'performance', ...employeeOwned,
  selfFields: ['progress'], filters: ['employee_id', 'status'],
}));
router.use('/performance/reviews', recordRouter({
  model: 'performance_reviews', module: 'performance',
  ownerPath: ['employees_performance_reviews_employee_idToemployees'], ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  employeeAliases: { employee: 'employees_performance_reviews_employee_idToemployees', reviewer: 'employees_performance_reviews_reviewer_idToemployees' },
  selfVisible: (review) => review.status !== 'draft',
  filters: ['employee_id', 'reviewer_id', 'status', 'year', 'quarter'], orderBy: [{ created_at: 'desc' }],
}));

router.get('/complaints', employeeRelationsController.listComplaints);
router.post('/complaints', employeeRelationsController.createComplaint);
router.put('/complaints/:id', employeeRelationsController.updateComplaint);
router.delete('/complaints/:id', employeeRelationsController.deleteComplaint);

export const employeeRelationsRoutes = router;
