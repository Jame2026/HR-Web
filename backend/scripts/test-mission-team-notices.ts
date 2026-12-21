import { applyApprovalDecisionToModule } from '../modules/approval-flows/services/approval-module-actions.js';
import { prepareRequestApproval } from '../modules/approval-flows/services/approval-request-start.js';
// Run with backend/node_modules/.bin/tsx --test backend/scripts/test-mission-team-notices.ts
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { recordApprovalDecision } from '../modules/approval-flows/services/approval-decision.js';
import { test } from 'node:test';
import type { Prisma, missions, approval_instances } from '@prisma/client';
import { notifyMissionManagers, readMissionTeamNotice } from '../modules/missions/missions/services/mission-team-notices.js';
import { applyMissionApproval, createMissionGroupWithApproval, findMissionApprovalLeads, missionGroupScope } from '../modules/missions/missions/services/mission-global-approval.js';
import { NotFoundError } from '../utils/http-error.js';

function fixture() {
  const notices: Prisma.notificationsCreateManyInput[] = [];
  const people: { id: string; display_name: string; department?: string; reports_to?: string; head_of_department_id?: string }[] = [
    { id: 'lead', reports_to: 'lead-manager', display_name: 'Leader' },
    { id: 'a', reports_to: 'manager', head_of_department_id: 'manager', display_name: 'A' },
    { id: 'b', reports_to: 'manager', head_of_department_id: 'head', display_name: 'B' },
    { id: 'c', reports_to: 'unlinked', display_name: 'C' },
    ...['manager', 'head', 'lead-manager', 'unlinked'].map(id => ({ id, display_name: id })),
  ];
  const ids = ['lead', 'a', 'b', 'c'];
  const rows = ids.map(employee_id => ({
    id: 'row-' + employee_id, employee_id, mission_group_id: null, status: 'pending_approval', team_employee_ids: ids,
    title: 'Branch visit', created_at: new Date(0), from_date: new Date(0), to_date: new Date(0),
    deleted_at: null, description: 'Private', attachment_url: 'Private',
  })) as missions[];
  const [lead, ...members] = rows;
  const stored = [...rows];
  const assignments = [{
    flow_id: 'flow', departments: [] as string[],
    flow: { name: 'Lead flow', steps: [{ mode: 'OR', reviewers: [{ type: 'supervisor' }, { type: 'department_head' }] }] },
  }];
  const tx = {
    system_settings: { findMany: async () => [] },
    departments: { findMany: () => [{ head_of_department_id: 'head' }] },
    approval_flow_assignments: { findMany: () => assignments },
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
      findMany: ({ where }: { where: Prisma.missionsWhereInput }) => stored.filter(row =>
        (where.mission_group_id === undefined || row.mission_group_id === where.mission_group_id)
        && (!where.id || row.id !== lead.id)),
      updateMany: ({ data, where }: { data: { status: string }; where: { id: { in: string[] } } }) =>
        stored.filter(row => where.id.in.includes(row.id)).forEach(row => { row.status = data.status; }),
    },
    approval_instances: {
      findMany: () => [],
      updateMany: () => ({ count: 1 }),
      create: ({ data }: { data: { participant_user_ids: string[] } }) => {
        assert.deepEqual(data.participant_user_ids, ['lead-manager']);
        return { ...data, id: 'approval' };
      },
    },
  } as unknown as Prisma.TransactionClient;
  return { tx, lead, members, notices, people, stored, assignments };
}

test('group creation keeps manager notices separate from the lead approval', async () => {
  const { tx, lead, members, notices } = fixture();
  const saved = await createMissionGroupWithApproval(tx, [lead, ...members].map(row => ({
    employee_id: row.employee_id, id: row.id, title: row.title, from_date: row.from_date, to_date: row.to_date,
  })), 'creator');
  assert.equal(saved.length, 4);
  assert.ok(saved[0].mission_group_id);
  assert.ok(saved.every(row => row.mission_group_id === saved[0].mission_group_id));
  assert.ok(saved.every(row => row.approval_instance_id === 'approval'));
  assert.deepEqual(notices.map(row => [row.recipient_user_id, row.entity_id]), [
    ['lead-manager', 'approval'], ['manager', lead.id], ['head', lead.id],
  ]);
});

test('one notice per manager across reporting roles, scoped to their own team', async () => {
  const { tx, lead, members, notices } = fixture();
  for (const row of [lead, ...members]) row.status = 'record';
  await notifyMissionManagers(tx, lead, members, 'record');
  assert.deepEqual(notices.map(row => row.recipient_user_id).sort(), ['head', 'lead-manager', 'manager']);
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

test('a solo direct record notifies the lead supervisor and department head with a working read-only link', async () => {
  const { tx, lead, stored, notices, people } = fixture();
  stored.splice(1);
  lead.status = 'record';
  lead.mission_group_id = randomUUID();
  lead.team_employee_ids = [lead.employee_id];
  people[0].head_of_department_id = 'head';
  await notifyMissionManagers(tx, lead, [], 'record');
  assert.deepEqual(notices.map(row => row.recipient_user_id).sort(), ['head', 'lead-manager']);
  for (const id of ['lead-manager', 'head']) {
    const view = await readMissionTeamNotice(tx, lead.id, id);
    assert.deepEqual(view.team, [{ name: 'Leader', status: 'record' }]);
  }
  people[0].reports_to = 'other';
  await assert.rejects(readMissionTeamNotice(tx, lead.id, 'lead-manager'), NotFoundError);
});

test('a shared supervisor receives one combined notice for the lead and additional employees', async () => {
  const { tx, lead, members, notices, people } = fixture();
  people[0].reports_to = 'manager';
  for (const row of [lead, ...members]) row.status = 'record';
  await notifyMissionManagers(tx, lead, members, 'record');
  assert.equal(notices.filter(row => row.recipient_user_id === 'manager').length, 1);
  const view = await readMissionTeamNotice(tx, lead.id, 'manager');
  assert.deepEqual(view.team.map(row => row.name), ['Leader', 'A', 'B']);
});

test('no extra notifications for a solo approval request or a deleted team member', async () => {
  const { tx, lead, members, notices } = fixture();
  await notifyMissionManagers(tx, lead, [], 'pending_approval');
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

test('reviewer void marks the mission and team as voided', async () => {
  const { tx, lead, stored } = fixture();
  const actor = { userId: 'manager', employeeId: randomUUID() };
  const instance = {
    module: 'mission', request_id: lead.id, employee_id: lead.employee_id, status: 'pending', requester_user_ids: [],
    decisions: [], version: 0, flow_snapshot: { name: 'Mission', stages: [
      { number: 1, mode: 'OR', groups: [[{ employeeId: actor.employeeId, userIds: [actor.userId], name: 'Manager' }]] },
    ] },
  } as unknown as approval_instances;
  await applyApprovalDecisionToModule(tx, instance, actor, 'cancel', 'Duplicate', 'Manager', 'reviewerVoid');
  for (const row of stored) assert.equal(row.status, 'voided');
  const view = await readMissionTeamNotice(tx, lead.id, 'manager');
  assert.deepEqual(view.team.map(row => row.status), ['voided', 'voided']);
});

test('identical submissions generate distinct group IDs', async () => {
  const { tx, stored } = fixture();
  const input = stored.map(({ employee_id, title, from_date, to_date }) => ({ employee_id, title, from_date, to_date }));
  const first = await createMissionGroupWithApproval(tx, input, 'creator');
  const second = await createMissionGroupWithApproval(tx, input, 'creator');
  assert.notEqual(first[0].mission_group_id, second[0].mission_group_id);
});

for (const legacy of [true, false]) {
  test(`HR CC closes only the target ${legacy ? 'legacy' : 'UUID'} submission and its manager notice`, async () => {
    const { tx, lead, stored, members } = fixture();
    const groupId = legacy ? null : randomUUID();
    for (const row of stored) row.mission_group_id = groupId;
    const other = stored.map(row => ({ ...row, id: randomUUID(), mission_group_id: 'other' }));
    stored.push(...other);
    if (!legacy) {
      stored.push({ ...other[1], id: randomUUID(), mission_group_id: null });
      members[0].created_at = new Date(300_000);
      members[0].title = 'Updated title';
    }
    const person = (name: string) => ({ employeeId: randomUUID(), userIds: [name], name });
    const hr = person('hr');
    const instance = {
      module: 'mission', employee_id: lead.employee_id, status: 'pending', requester_user_ids: ['hr'],
      decisions: [], version: 0, flow_snapshot: { name: 'Mission', orderedCc: true, stages: [
        { number: 1, mode: 'AND', groups: [[person('supervisor')], [person('head')]] },
        { number: 2, mode: 'CC', groups: [[hr]] },
      ] },
    } as unknown as approval_instances;
    const actor = { employeeId: hr.employeeId, userId: 'hr' };
    const decision = await recordApprovalDecision(tx, instance, actor, 'approve', 'Approved by HR');
    assert.equal(decision.byCc, true);
    await applyMissionApproval(tx, lead.id, decision, actor, 'Approved by HR');
    for (const row of stored) {
      assert.equal(row.status, row.mission_group_id === groupId ? 'approved' : 'pending_approval');
    }
    const view = await readMissionTeamNotice(tx, lead.id, 'manager');
    assert.deepEqual(view.team.map(row => row.status), ['approved', 'approved']);
  });
}

test('mixed list resolves each follower to the approval in its own submission', async () => {
  const { lead, members } = fixture();
  const leads = [null, randomUUID(), randomUUID()].map(mission_group_id => ({ ...lead, id: randomUUID(), mission_group_id }));
  const followers = leads.map(row => ({ ...members[0], id: randomUUID(), mission_group_id: row.mission_group_id }));
  const tx = {
    missions: { findMany: () => [...leads, ...followers] },
    approval_instances: { findMany: () => leads.map(row => ({ request_id: row.id })) },
  } as unknown as Prisma.TransactionClient;
  const resolved = await findMissionApprovalLeads(tx, followers);
  followers.forEach((row, index) => assert.equal(resolved.get(row.id), leads[index].id));
  assert.deepEqual(missionGroupScope([followers[1], followers[1]]), {
    OR: [{ mission_group_id: { in: [leads[1].mission_group_id] } }],
  });
  assert.equal(missionGroupScope([followers[0]]).OR?.[0].mission_group_id, null);
});

test('each teammate follows their own assigned manager rules, excluding CC and unmatched employees', async () => {
  const { tx, lead, members, people, notices, assignments } = fixture();
  people[1].department = 'IT';
  people[1].head_of_department_id = 'head';
  people[2].department = 'HR';
  people[3].reports_to = 'lead-manager';
  assignments[0].departments = ['IT'];
  assignments[0].flow.steps = [
    { mode: 'OR', reviewers: [{ type: 'supervisor' }] },
    { mode: 'CC', reviewers: [{ type: 'department_head' }] },
  ];
  assignments.push({ flow_id: 'hr', departments: ['HR'], flow: {
    name: 'HR', steps: [{ mode: 'AND', reviewers: [{ type: 'department_head' }] }],
  } });
  await notifyMissionManagers(tx, lead, members, 'pending_approval');
  assert.deepEqual(notices.map(row => row.recipient_user_id).sort(), ['head', 'manager']);
  assert.deepEqual((await readMissionTeamNotice(tx, lead.id, 'manager')).team.map(row => row.name), ['A']);
  assert.deepEqual((await readMissionTeamNotice(tx, lead.id, 'head')).team.map(row => row.name), ['B']);
  assignments.length = 0;
  await assert.rejects(readMissionTeamNotice(tx, lead.id, 'manager'), NotFoundError);
  await notifyMissionManagers(tx, lead, members, 'approved');
  assert.equal(notices.length, 2);
});

test('filing supervisor receives the regular mission approval for their direct report', async () => {
  const { tx, lead, notices, assignments, people } = fixture();
  const result = await createMissionGroupWithApproval(tx, [{
    employee_id: lead.employee_id, title: lead.title, from_date: lead.from_date, to_date: lead.to_date,
  }], 'lead-manager');
  assert.equal(result[0].status, 'pending_approval');
  assert.ok(notices.some(row => row.recipient_user_id === 'lead-manager' && row.title?.includes('Approval required')));
  const input = {module: 'mission' as const, employeeId: lead.employee_id, branchId: null, creator: 'lead-manager'};
  people[0].head_of_department_id = 'head';
  assignments[0].flow.steps[0].mode = 'AND';
  const prepared = await prepareRequestApproval(tx, input);
  assert.deepEqual(prepared?.snapshot.stages[0].groups.map(group => group[0].employeeId), ['lead-manager', 'head']);
  // A creator matching only the department-head rule still needs another eligible approver.
  people[0].reports_to = undefined;
  people[0].head_of_department_id = 'lead-manager';
  await assert.rejects(prepareRequestApproval(tx, input), /No eligible approver/);
});

test('a supervisor filing for a group saves a personal assignment notice for each linked employee', async () => {
  const { tx, lead, members, notices } = fixture();
  const accounts = ['lead-manager', 'manager', 'head', 'lead', 'a', 'b'];
  Object.assign(tx.user_role_assignments, { findMany: () => accounts.map(user_id => ({ user_id })) });
  const rows = [lead, ...members].map(({ id, employee_id, title, from_date, to_date }) => ({
    id, employee_id, title, from_date, to_date, mission_type: 'Official Mission',
  }));
  await createMissionGroupWithApproval(tx, rows, 'lead-manager');
  const assigned = notices.filter(row => row.title === 'Mission / Outside Work Assignment');
  assert.deepEqual(assigned.map(row => row.recipient_user_id).sort(), ['a', 'b', 'lead']);
  assert.ok(assigned.every(row => row.entity_id === lead.id));
});

for (const module of ['time_request', 'mission', 'leave'] as const) {
  test(module + ' uses only the employee reporting line even when the department has a head', async () => {
    const { tx, people } = fixture();
    const subject = people[0];
    subject.department = 'Operations';
    const preview = () => prepareRequestApproval(tx, {
      module, employeeId: subject.id, branchId: null, creator: 'creator',
    });
    assert.deepEqual((await preview())?.reviewerRows.map(row => row.type), ['supervisor']);
    subject.head_of_department_id = 'head';
    assert.deepEqual((await preview())?.reviewerRows.map(row => row.type), ['supervisor', 'department_head']);
    delete subject.reports_to;
    assert.deepEqual((await preview())?.reviewerRows.map(row => row.type), ['department_head']);
    delete subject.head_of_department_id;
    await assert.rejects(preview, /No approver found/);
  });
}
