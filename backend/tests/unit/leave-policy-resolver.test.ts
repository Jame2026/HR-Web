import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveLeavePolicy } from '../../modules/leave/policies/leave-policy-resolver.js';

const owner = '00000000-0000-4000-8000-000000000001';
const supervisor = '00000000-0000-4000-8000-000000000002';
const hod = '00000000-0000-4000-8000-000000000003';
const branch = '00000000-0000-4000-8000-000000000004';

function fixture(steps: object[], departments = [{ head_of_department_id: hod }]) {
  const employee = { id: owner, deleted_at: null, branch_id: branch, bu_full_name: 'BU', site: 'Site', department: 'HR', position: 'Officer', employment_type: 'Full Time', reports_to: supervisor };
  return {
    leave_requests: { findFirst: async () => ({ employees: employee }) },
    $queryRaw: async () => [{ id: 'policy', sort_order: 1, business_units: ['BU'], sites: ['Site'], departments: ['HR'], positions: [], employee_types: [], steps }],
    departments: { findMany: async () => departments },
    app_roles: { findMany: async () => [{ id: 1n }] },
    user_role_assignments: { findMany: async () => [{ email: 'reviewer@example.test' }] },
    employees: { findFirst: async ({ where }: any) => ({ id: where.id }), findMany: async () => [{ id: supervisor }] },
  } as any;
}
const entry = (id: string, flowType: string, number: number) => ({ id, step: number, flowType });

test('resolves supervisor and department head to employee IDs', async () => {
  const result = await resolveLeavePolicy(fixture([entry('a', 'Line Supervisor', 1), entry('b', 'Head of Department', 2)]), owner);
  assert.deepEqual(result.steps.map((step) => step.participants), [[supervisor], [hod]]);
});

test('rejects unsupported, missing, ambiguous, and self approvers', async () => {
  await assert.rejects(resolveLeavePolicy(fixture([entry('a', 'Other', 1)]), owner), /Unsupported/);
  await assert.rejects(resolveLeavePolicy(fixture([entry('a', 'Employee', 1)]), owner), /no valid approver/);
  await assert.rejects(resolveLeavePolicy(fixture([entry('a', 'Head of Department', 1)], [{ head_of_department_id: hod }, { head_of_department_id: supervisor }]), owner), /unambiguously/);
  await assert.rejects(resolveLeavePolicy(fixture([{ ...entry('a', 'Employee', 1), employeeId: owner }]), owner), /no valid approver/);
});

test('resolves a configured role to branch-scoped employee IDs', async () => {
  const result = await resolveLeavePolicy(fixture([{ ...entry('a', 'Role', 1), description: 'Reviewer' }]), owner);
  assert.deepEqual(result.steps[0].participants, [supervisor]);
  const ambiguous = fixture([{ ...entry('a', 'Role', 1), description: 'Reviewer' }]);
  ambiguous.app_roles.findMany = async () => [{ id: 1n }, { id: 2n }];
  await assert.rejects(resolveLeavePolicy(ambiguous, owner), /unambiguously/);
});
