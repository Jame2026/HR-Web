import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma } from '@prisma/client';
import { resolveRequestAccess } from '../services/request-access-policy.js';
import { canManageTimeRequest, isTimeRequestWorkLocationAllowed, listScope } from '../modules/attendance/controllers/time-request/time-request-shared.js';

test('time requests allow an assigned or recorded site outside the current branch', async () => {
  const employee = { id: 'employee', branch_id: 'A', default_work_location_id: 'default' };
  const date = new Date('2026-12-17T00:00:00Z');
  const tx = {
    work_locations: { findFirst: async ({ where }: Prisma.work_locationsFindFirstArgs) => {
      assert.equal(where?.deleted_at, null);
      return where?.id === 'missing' ? null : { branch_id: where?.id === 'local' ? 'A' : 'B' };
    } },
    attendance_records: { findFirst: async ({ where }: Prisma.attendance_recordsFindFirstArgs) => {
      assert.equal(where?.employee_id, employee.id);
      assert.equal(where?.deleted_at, null);
      return where?.work_location_id === 'recorded' && where.date === date ? { id: 1 } : null;
    } },
  } as unknown as Prisma.TransactionClient;
  for (const location of ['local', 'default', 'recorded']) {
    assert.equal(await isTimeRequestWorkLocationAllowed(tx, employee, location, date), true);
  }
  for (const location of ['unrelated', 'missing']) {
    assert.equal(await isTimeRequestWorkLocationAllowed(tx, employee, location, date), false);
  }
  assert.equal(await isTimeRequestWorkLocationAllowed(tx, employee, 'recorded', new Date('2026-12-18T00:00:00Z')), false);
});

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
