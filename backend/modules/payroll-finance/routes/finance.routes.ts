import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { branchRecordRouter } from '../../../routes/record-router.js';
import { expenseWrite, policyWrite } from '../policies/payroll-finance-write-policy.js';

const finance = Router();
finance.use(authenticate);
finance.use('/expenses', branchRecordRouter({
  model: 'expense_records', module: 'finance', softDelete: true, relations: ['branches'], beforeWrite: expenseWrite,
  filters: ['branch_id', 'status', 'category'], orderBy: [{ date: 'desc' }],
}));
finance.use('/branch-policies', branchRecordRouter({
  model: 'branch_finance_policies', module: 'finance', filters: ['branch_id'], allowDelete: false, beforeWrite: policyWrite,
}));

export const financeRoutes = finance;
