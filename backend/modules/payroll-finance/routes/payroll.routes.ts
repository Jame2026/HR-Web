import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { branchRecordRouter, recordRouter } from '../../../routes/record-router.js';
import { payrollApprovalWrite, payrollRunWrite, policyWrite } from '../policies/payroll-finance-write-policy.js';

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
  model: 'branch_payroll_policies', module: 'payroll', filters: ['branch_id'], allowDelete: false, beforeWrite: policyWrite,
}));
// Runs are prepared by payroll staff; changing status beyond draft/pending needs payroll approval.
payroll.use('/runs', branchRecordRouter({
  model: 'payroll_runs', module: 'payroll', fieldModules: { status: 'payroll-approval' },
  createAllowed: { status: ['draft', 'pending', 'pending_approval'] }, beforeWrite: payrollRunWrite,
  filters: ['branch_id', 'period', 'status', 'department'], orderBy: [{ created_at: 'desc' }],
}));
payroll.use('/approvals', branchRecordRouter({
  model: 'payroll_approvals', module: 'payroll', parent: { column: 'run_id', model: 'payroll_runs' },
  fieldModules: { status: 'payroll-approval', acted_at: 'payroll-approval', notes: 'payroll-approval' },
  createAllowed: { status: ['pending'], notes: [null] }, beforeWrite: payrollApprovalWrite,
  filters: ['run_id', 'status'], orderBy: [{ created_at: 'asc' }],
}));

export const payrollRoutes = payroll;
