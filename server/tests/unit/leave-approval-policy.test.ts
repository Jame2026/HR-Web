import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateApprovalStages, type ApprovalPolicyStep } from '../../modules/leave/policies/leave-approval-policy.js';

const step = (id: string, stage: number, employeeId: string, condition = 'AND'): ApprovalPolicyStep => ({ id, step: stage, flowType: 'Employee', employeeId, approvalCondition: condition });
const resolve = (entry: ApprovalPolicyStep) => entry.employeeId ? [entry.employeeId] : null;

test('AND steps require every approver before advancing', () => {
  const steps = [step('a', 1, 'alice'), step('b', 1, 'bob'), step('c', 2, 'carol')];
  assert.deepEqual(evaluateApprovalStages(steps, [], 'carol', resolve), { state: 'pending', step: 1, eligibleStepIds: [] });
  assert.deepEqual(evaluateApprovalStages(steps, [{ stepId: 'a', employeeId: 'alice' }], 'bob', resolve), { state: 'pending', step: 1, eligibleStepIds: ['b'] });
  assert.deepEqual(evaluateApprovalStages(steps, [{ stepId: 'a', employeeId: 'alice' }, { stepId: 'b', employeeId: 'bob' }], 'carol', resolve), { state: 'pending', step: 2, eligibleStepIds: ['c'] });
});

test('OR requires one valid decision, CC cannot authorize, and forged decisions do not count', () => {
  const steps = [step('a', 1, 'alice'), step('b', 1, 'bob', 'OR'), step('cc', 2, 'claire', 'CC')];
  assert.equal(evaluateApprovalStages(steps, [{ stepId: 'a', employeeId: 'intruder' }], 'claire', resolve).state, 'pending');
  assert.equal(evaluateApprovalStages(steps, [{ stepId: 'b', employeeId: 'bob' }], 'claire', resolve).state, 'complete');
});

test('ambiguous steps and mixed stage operators fail closed', () => {
  assert.equal(evaluateApprovalStages([step('a', 1, '')], [], 'alice', resolve).state, 'invalid');
  assert.equal(evaluateApprovalStages([step('a', 1, 'a'), step('b', 1, 'b', 'AND'), step('c', 1, 'c', 'OR')], [], 'a', resolve).state, 'invalid');
  assert.equal(evaluateApprovalStages([step('a', 1, 'alice'), step('b', 2, '')], [], 'alice', resolve).state, 'invalid');
});

test('day conditions are enforced and unsupported conditions fail closed', () => {
  const steps = [step('a', 1, 'alice'), { ...step('b', 2, 'bob'), condition: '>=5' }];
  const decisions = [{ stepId: 'a', employeeId: 'alice' }];
  assert.equal(evaluateApprovalStages(steps, decisions, 'bob', resolve, 2).state, 'complete');
  assert.deepEqual(evaluateApprovalStages(steps, decisions, 'bob', resolve, 5), { state: 'pending', step: 2, eligibleStepIds: ['b'] });
  assert.equal(evaluateApprovalStages(steps, decisions, 'bob', resolve).state, 'invalid');
  assert.equal(evaluateApprovalStages([{ ...step('a', 1, 'alice'), condition: '<3' }], [], 'alice', resolve, 2).state, 'invalid');
});
