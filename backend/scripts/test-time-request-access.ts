import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma } from '@prisma/client';
import { resolveRequestAccess } from '../services/request-access-policy.js';
import { canManageTimeRequest, listScope } from '../modules/attendance/controllers/time-request/time-request-shared.js';

test('attendance module access limits listing to related requests and explicit approvals', async () => {
  const role = { branch_id: 'A', is_admin: false, allowed_modules: ['attendance'] };
  const access = resolveRequestAccess(role, 'attendance', { employeeId: 'employee' });
  const db = { approval_instances: { findMany: async ({ where }: Prisma.approval_instancesFindManyArgs) => {
    assert.deepEqual(where, { module: 'time_request', OR: [
      { participant_user_ids: { has: 'user' } }, { requester_user_ids: { has: 'user' } },
    ] });
    return [{ request_id: 'assigned' }];
  } } } as unknown as Prisma.TransactionClient;
  assert.deepEqual(await listScope(access, 'user', db), { OR: [
    { created_by: 'user' }, { employee_id: 'employee' },
    { branch_id: 'A', OR: [
      { approver_id: 'employee' },
      { employees_time_requests_employee_idToemployees: { OR: [
        { reports_to: 'employee' }, { head_of_department_id: 'employee' },
      ] } },
    ] }, { id: { in: ['assigned'] } },
  ] });
  assert.equal(canManageTimeRequest(access, 'A'), false);
  const admin = resolveRequestAccess({ ...role, is_admin: true }, 'attendance', {});
  assert.equal(canManageTimeRequest(admin, 'A'), true);
  assert.equal(canManageTimeRequest(admin, 'B'), false);
});
