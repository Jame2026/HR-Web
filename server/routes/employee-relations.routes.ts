import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { employeeRelationsController } from '../controllers/employee-relations.controller.js';
import { branchRecordRouter, recordRouter } from './record-router.js';
import { trainingRoomRoutes } from './training-room.routes.js';

/** Movements, exits, training, disciplinary, performance and complaints, mounted at /hr. */
const router = Router();
router.use(authenticate);
router.use(trainingRoomRoutes);

const employeeOwned = { ownerPath: ['employees'], ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [] as string[], employeeExtraFields: [] as string[] };

/** Performance review's task summary exposes only status/date aggregates for an in-scope employee. */
router.get('/performance/employees/:employeeId/task-stats', employeeRelationsController.taskStats);
router.get('/movements/change-status-types', employeeRelationsController.getMovementChangeStatusTypes);
router.put('/movements/change-status-types', employeeRelationsController.saveMovementChangeStatusTypes);
/** Legacy movement entries are read-only; audit logs are never deleted through the API. */
router.get('/movements/legacy', employeeRelationsController.legacyMovements);

router.use('/movements', recordRouter({
  model: 'employee_movements', module: 'employees', ...employeeOwned,
  softDelete: true, filters: ['employee_id', 'movement_type', 'branch_id'], orderBy: [{ effective_date: 'desc' }],
}));
router.use('/exits', recordRouter({
  model: 'employee_exits', module: 'exit', ...employeeOwned,
  filters: ['employee_id', 'status', 'exit_type'], orderBy: [{ created_at: 'desc' }],
}));
router.use('/exit-types', branchRecordRouter({ model: 'exit_types', module: 'exit', publicRead: true, filters: ['status'], orderBy: [{ display_order: 'asc' }] }));
router.use('/exit-reason-types', branchRecordRouter({ model: 'exit_reason_types', module: 'exit', publicRead: true, filters: ['status'], orderBy: [{ display_order: 'asc' }] }));
router.use('/training/courses', branchRecordRouter({
  model: 'training_courses', module: 'training', publicRead: true, softDelete: true, relations: ['branches'],
  filters: ['branch_id', 'status', 'category'], orderBy: [{ created_at: 'desc' }],
}));
router.use('/training/enrollments', recordRouter({
  model: 'training_enrollments', module: 'training', ...employeeOwned, relations: ['training_courses'],
  // Employees may enrol themselves and report their own progress.
  selfCreate: true, selfFields: ['progress'],
  softDelete: true, filters: ['employee_id', 'course_id', 'status'], orderBy: [{ enrolled_at: 'desc' }],
}));
router.use('/disciplinary/records', recordRouter({
  model: 'disciplinary_records', module: 'disciplinary', ...employeeOwned,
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
  filters: ['employee_id', 'reviewer_id', 'status', 'year', 'quarter'], orderBy: [{ created_at: 'desc' }],
}));

// ---- Complaints & suggestions: confidential ('complaints' module) ----
router.get('/complaints', employeeRelationsController.listComplaints);
router.post('/complaints', employeeRelationsController.createComplaint);
router.patch('/complaints/:id', employeeRelationsController.updateComplaint);
router.delete('/complaints/:id', employeeRelationsController.deleteComplaint);

export const employeeRelationsRoutes = router;
