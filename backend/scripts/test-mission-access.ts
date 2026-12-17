import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma } from '@prisma/client';
import { resolveRequestAccess } from '../services/request-access-policy.js';
import { missionReadScope, canManageMission, canIncludeMissionMember } from '../modules/missions/missions/policies/mission-access.js';
import { MissionCreateSchema, MissionUpdateSchema } from '../validators/missions.validator.js';

const role = { branch_id: 'A', is_admin: false, allowed_modules: ['missions'], category: 'line_manager' };
const manager = resolveRequestAccess(role, 'missions', { employeeId: 'manager' });

test('self-service Mission teams can span business units when the requester is the lead', () => {
  const employee = resolveRequestAccess({ ...role, category: 'employee' }, 'missions', { employeeId: 'self' });
  const lead = { id: 'self' };
  assert.equal(canIncludeMissionMember(employee, lead, { id: 'teammate', branch_id: 'A' }), true);
  assert.equal(canIncludeMissionMember(employee, lead, { id: 'teammate', branch_id: 'B' }), true);
  assert.equal(canIncludeMissionMember(employee, { id: 'other' }, { id: 'teammate', branch_id: 'B' }), false);
  assert.equal(canIncludeMissionMember(employee, lead, { id: 'teammate', branch_id: null }), false);
  assert.equal(canIncludeMissionMember(manager, { id: 'manager' }, { id: 'teammate', branch_id: 'B' }), false);
});

test('management requires an administrator within scope', () => {
  const admin = resolveRequestAccess({ ...role, is_admin: true }, 'missions', {});
  assert.equal(canManageMission(manager, 'A'), false);
  assert.equal(canManageMission(admin, 'A'), true);
  assert.equal(canManageMission(admin, 'B'), false);
  assert.equal(canManageMission(admin, null), false);
  assert.equal(canManageMission(resolveRequestAccess({ ...role, is_admin: true, branch_id: null }, 'missions', {}), 'B'), true);
});

test('manager sees own and reporting records without expanding unrelated teams', async () => {
  const db = { approval_instances: { findMany: async () => [] } } as unknown as Prisma.TransactionClient;
  assert.deepEqual(await missionReadScope(db, manager, 'user'), { OR: [
    { employee_id: 'manager' },
    { employees_missions_employee_idToemployees: { branch_id: 'A', OR: [
      { reports_to: 'manager' }, { head_of_department_id: 'manager' },
    ] } },
  ] });
  assert.deepEqual(await missionReadScope(db, resolveRequestAccess(null, 'missions', {}), 'user'), { OR: [] });
});

test('explicit approval membership grants group reads without administrative rights', async () => {
  const db = {
    approval_instances: { findMany: async ({ where }: Prisma.approval_instancesFindManyArgs) => {
      assert.deepEqual(where, { module: 'mission', OR: [
        { participant_user_ids: { has: 'cc' } }, { requester_user_ids: { has: 'cc' } },
      ] });
      return [{ request_id: 'lead' }];
    } },
    missions: { findMany: async () => [{ mission_group_id: 'group' }] },
  } as unknown as Prisma.TransactionClient;
  const access = resolveRequestAccess(null, 'missions', {});
  assert.deepEqual(await missionReadScope({ approval_instances: { findMany: async () => [] } } as unknown as Prisma.TransactionClient, manager, 'user', 'comment'), { OR: [{ employee_id: 'manager' }] });
  assert.deepEqual(await missionReadScope(db, access, 'cc'), { OR: [
    { id: { in: ['lead'] } }, { mission_group_id: { in: ['group'] } },
  ] });
  assert.equal(canManageMission(access, 'A'), false);
});

test('creation and attachment changes reject caller-controlled approval and identity fields', () => {
  const create = { assigned_to: 'employee', title: 'Trip' };
  assert.ok(MissionCreateSchema.safeParse(create).success);
  const attachment = { attachment_url: null };
  assert.ok(MissionUpdateSchema.safeParse(attachment).success);
  for (const field of [{ status: 'done' }, { status: 'approved' }, { assigned_by: 'someone' }, { mission_group_id: 'other' }]) {
    assert.equal(MissionCreateSchema.safeParse({ ...create, ...field }).success, false);
    assert.equal(MissionUpdateSchema.safeParse({ ...attachment, ...field }).success, false);
  }
  assert.equal(MissionUpdateSchema.safeParse({ ...attachment, team_employee_ids: [] }).success, false);
});
