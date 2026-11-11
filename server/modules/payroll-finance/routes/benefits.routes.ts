import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { branchRecordRouter, recordRouter } from '../../../routes/record-router.js';

const benefits = Router();
benefits.use(authenticate);
benefits.use('/plans', branchRecordRouter({
  model: 'benefit_plans', module: 'benefits', publicRead: true, filters: ['branch_id', 'status', 'type'], orderBy: [{ name: 'asc' }],
}));
benefits.use('/enrollments', recordRouter({
  model: 'benefit_enrollments', module: 'benefits', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  selfCreate: true, selfFields: ['status'], filters: ['employee_id', 'plan_id', 'status'], orderBy: [{ created_at: 'desc' }],
  employeeExtraFields: [], relations: ['benefit_plans'],
}));

export const benefitsRoutes = benefits;
