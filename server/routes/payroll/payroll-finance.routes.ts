import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { branchRecordRouter, recordRouter } from '../record-router.js';

/** Payroll ('payroll', 'payroll-approval'): employees read only their own payroll records. */
const payroll = Router();
payroll.use(authenticate);
payroll.use('/records', recordRouter({
  model: 'payroll_records', module: 'payroll', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  softDelete: true, filters: ['employee_id', 'month', 'status', 'branch_id'], orderBy: [{ month: 'desc' }],
  employeeExtraFields: [],
}));
payroll.use('/branch-policies', branchRecordRouter({
  model: 'branch_payroll_policies', module: 'payroll', filters: ['branch_id'], allowDelete: false,
}));
// Runs are prepared by payroll staff; changing status beyond draft/pending needs payroll approval.
payroll.use('/runs', branchRecordRouter({
  model: 'payroll_runs', module: 'payroll', fieldModules: { status: 'payroll-approval' },
  createAllowed: { status: ['draft', 'pending', 'pending_approval'] },
  filters: ['branch_id', 'period', 'status', 'department'], orderBy: [{ created_at: 'desc' }],
}));
payroll.use('/approvals', branchRecordRouter({
  model: 'payroll_approvals', module: 'payroll', parent: { column: 'run_id', model: 'payroll_runs' },
  fieldModules: { status: 'payroll-approval', acted_at: 'payroll-approval', notes: 'payroll-approval' },
  createAllowed: { status: ['pending'], notes: [null] },
  filters: ['run_id', 'status'], orderBy: [{ created_at: 'asc' }],
}));

/** Finance ('finance'). */
const finance = Router();
finance.use(authenticate);
finance.use('/expenses', branchRecordRouter({
  model: 'expense_records', module: 'finance', softDelete: true, relations: ['branches'],
  filters: ['branch_id', 'status', 'category'], orderBy: [{ date: 'desc' }],
}));
finance.use('/branch-policies', branchRecordRouter({
  model: 'branch_finance_policies', module: 'finance', filters: ['branch_id'], allowDelete: false,
}));

/** Benefits ('benefits'): plans are visible to everyone; employees enrol or opt out themselves. */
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

/** Daily work logs: employees manage their own; 'self-service' module holders see their branch. */
const workLogs = Router();
workLogs.use(authenticate);
workLogs.use('/', recordRouter({
  model: 'work_logs', module: 'self-service', ownerPath: ['employees'],
  ownerColumn: 'employee_id', ownerModel: 'employees', ownerModelPath: [],
  selfCreate: true, selfFields: ['log_date', 'start_time', 'end_time', 'activity', 'notes'],
  softDelete: true, filters: ['employee_id', 'log_date'], orderBy: [{ log_date: 'desc' }],
}));

export const payrollRoutes = payroll;
export const financeRoutes = finance;
export const benefitsRoutes = benefits;
export const workLogRoutes = workLogs;
