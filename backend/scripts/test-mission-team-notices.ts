// Run with backend/node_modules/.bin/tsx --test backend/scripts/test-mission-team-notices.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Prisma, missions } from '@prisma/client';
import { notifyMissionManagers, readMissionTeamNotice } from '../modules/missions/missions/services/mission-team-notices.js';
import { applyMissionApproval, createMissionGroupWithApproval } from '../modules/missions/missions/services/mission-global-approval.js';
import { NotFoundError } from '../utils/http-error.js';

function fixture() {
  const notices: Prisma.notificationsCreateManyInput[] = [];
  const people: { id: string; display_name: string; reports_to?: string; head_of_department_id?: string }[] = [
    { id: 'lead', reports_to: 'lead-manager', display_name: 'Leader' },
    { id: 'a', reports_to: 'manager', head_of_department_id: 'manager', display_name: 'A' },
    { id: 'b', reports_to: 'manager', head_of_department_id: 'head', display_name: 'B' },
    { id: 'c', reports_to: 'unlinked', display_name: 'C' },
    ...['manager', 'head', 'lead-manager', 'unlinked'].map(id => ({ id, display_name: id })),
  ];
  const ids = ['lead', 'a', 'b', 'c'];
  const rows = ids.map(employee_id => ({
    id: 'row-' + employee_id, employee_id, status: 'pending_approval', team_employee_ids: ids,
    title: 'Branch visit', created_at: new Date(0), from_date: new Date(0), to_date: new Date(0),
    deleted_at: null, description: 'Private', attachment_url: 'Private',
  })) as missions[];
  const [lead, ...members] = rows;
  const tx = {
    approval_flow_assignments: { findMany: () => [{
      flow_id: 'flow', flow: { name: 'Lead flow', steps: [{ mode: 'OR', reviewers: [{ type: 'supervisor' }] }] },
    }] },
    employees: {
      findFirst: () => people[0],
      findMany: ({ where }: { where: { id: string | { in: string[] } } }) =>
        people.filter(p => typeof where.id === 'string' ? where.id === p.id : where.id.in.includes(p.id)),
      findUnique: () => people[0],
    },
    user_role_assignments: { findMany: () => ['manager', 'head', 'lead-manager'].map(user_id => ({ user_id })) },
    notifications: {
      createMany: ({ data }: { data: typeof notices }) => notices.push(...data),
      findFirst: ({ where }: { where: Record<string, string> }) => notices.find(row =>
        Object.entries(where).every(([key, value]) => row[key as keyof typeof row] === value)),
    },
    missions: {
      create: ({ data }: { data: missions }) => data,
      findFirst: () => ({ ...lead, employees_missions_employee_idToemployees: people[0] }),
      findUnique: () => lead,
      findMany: ({ where }: { where: { id?: unknown } }) => where.id ? members : rows,
      updateMany: ({ data }: { data: { status: string } }) => rows.forEach(row => { row.status = data.status; }),
    },
    approval_instances: {
      findMany: () => [],
      create: ({ data }: { data: { participant_user_ids: string[] } }) => {
        assert.deepEqual(data.participant_user_ids, ['lead-manager']);
        return { ...data, id: 'approval' };
      },
    },
  } as unknown as Prisma.TransactionClient;
  return { tx, lead, members, notices, people };
}

test('group creation keeps manager notices separate from the lead approval', async () => {
  const { tx, lead, members, notices } = fixture();
  const saved = await createMissionGroupWithApproval(tx, [lead, ...members].map(row => ({
    employee_id: row.employee_id, id: row.id, title: row.title, from_date: row.from_date, to_date: row.to_date,
  })), 'creator');
  assert.equal(saved.length, 4);
  assert.ok(saved.every(row => row.approval_instance_id === 'approval'));
  assert.deepEqual(notices.map(row => [row.recipient_user_id, row.entity_id]), [
    ['lead-manager', 'approval'], ['manager', lead.id], ['head', lead.id],
  ]);
});

test('one notice per manager across reporting roles, scoped to their own team', async () => {
  const { tx, lead, members, notices } = fixture();
  for (const member of members) member.status = 'record';
  await notifyMissionManagers(tx, lead, members, 'record');
  assert.deepEqual(notices.map(row => row.recipient_user_id).sort(), ['head', 'manager']);
  assert.match(notices.find(row => row.recipient_user_id === 'manager')!.message!, /A, B/);
  const view = await readMissionTeamNotice(tx, lead.id, 'head');
  assert.deepEqual(view.team, [{ name: 'B', status: 'record' }]);
  assert.equal('description' in view || 'attachment_url' in view || 'approval_instance_id' in view, false);
});

test('a link requires both a personal notice and a current reporting relationship', async () => {
  const { tx, lead, members, people } = fixture();
  await assert.rejects(readMissionTeamNotice(tx, lead.id, 'manager'), NotFoundError);
  await notifyMissionManagers(tx, lead, members, 'pending_approval');
  await assert.rejects(readMissionTeamNotice(tx, lead.id, 'other'), NotFoundError);
  people[2].head_of_department_id = 'other';
  await assert.rejects(readMissionTeamNotice(tx, lead.id, 'head'), NotFoundError);
});

test('no notifications for a solo mission or a deleted team member', async () => {
  const { tx, lead, members, notices } = fixture();
  await notifyMissionManagers(tx, lead, [], 'record');
  await notifyMissionManagers(tx, lead, [{ ...members[0], deleted_at: new Date() }], 'approved');
  assert.equal(notices.length, 0);
});

for (const status of ['pending', 'approved', 'rejected', 'cancelled'] as const) {
  test(`approval result ${status} updates managers only on completion`, async () => {
    const { tx, lead, notices } = fixture();
    await applyMissionApproval(tx, lead.id, { status, at: new Date(), decisions: [], step: 1, nextStep: null, byCc: false },
      { userId: 'reviewer', employeeId: 'reviewer' }, '');
    assert.equal(notices.length, status === 'pending' ? 0 : 2);
    if (status !== 'pending') {
      const view = await readMissionTeamNotice(tx, lead.id, 'manager');
      assert.deepEqual(view.team.map(member => member.status), [status, status]);
    }
  });
}
