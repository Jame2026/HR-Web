import assert from 'node:assert/strict';
import test from 'node:test';
import type { Prisma, approval_instances, leave_requests, missions } from '@prisma/client';
import { readApprovalState, recordApprovalDecision, getApprovalDecisionRole, prepareRequestApproval, startRequestApproval } from '../../modules/approval-flows/approval-flow.service.js';
import { applyApprovalDecisionToModule } from '../../modules/approval-flows/approval-module-actions.js';
import { assignmentSchema, flowSchema, findPendingApprovalStage, type FlowDecision, type FlowSnapshot } from '../../modules/approval-flows/approval-policy.js';

test('preserves reviewer conditions and print options while accepting older flows', () => {
  const flow = {
    name: 'Approval',
    is_active: true,
    steps: [{ mode: 'OR', reviewers: [
      { type: 'supervisor', minimumLeaveDays: 0.5, displayInPrint: false },
      { type: 'department_head' },
    ] }],
  };
  assert.deepEqual(flowSchema.parse(flow), flow);
  flow.steps[0].reviewers[0].minimumLeaveDays = -1;
  assert.equal(flowSchema.safeParse(flow).success, false);
});

const [owner, supervisor, finance, hr, cc] = [1, 2, 3, 4, 5].map(index => `11111111-1111-4111-8111-11111111111${index}`);
const member = (id: string) => ({ employeeId: id, name: id, userIds: [`user-${id}`] });
const snapshot: FlowSnapshot = {
  name: 'Company policy',
  stages: [
    { number: 1, mode: 'AND', groups: [[member(supervisor)], [member(finance)]] },
    { number: 2, mode: 'CC', groups: [[member(cc)]] },
    { number: 3, mode: 'OR', groups: [[member(hr)], [member(cc)]] },
  ],
};

function fixture() {
  const notices: { recipient_user_id: string; title: string; entity_id: string }[] = [];
  let instance: approval_instances;
  const tx = {
    approval_instances: {
      findUnique: async () => instance,
      create: async ({ data }: { data: approval_instances }) => {
        instance = { ...data, id: 'request-flow', status: 'pending', decisions: [], version: 0 };
        return instance;
      },
      updateMany: async ({ where, data }: { where: { version: number }; data: Partial<approval_instances> }) => {
        if (instance.version !== where.version) return { count: 0 };
        instance = { ...instance, ...data, version: instance.version + 1 };
        return { count: 1 };
      },
    },
    notifications: { createMany: async ({ data }: { data: typeof notices }) => { notices.push(...data); } },
    employees: { findFirst: async ({ where }: { where: { id: string } }) => ({ id: where.id }) },
  } as unknown as Prisma.TransactionClient;
  return { tx, notices, current: () => instance };
}

const actor = (employeeId: string) => ({ employeeId, userId: `user-${employeeId}` });

test('a matched mission waits for approval and enters the normal task workflow after approval', async () => {
  const f = fixture();
  const mission = {
    id: finance, employee_id: owner, branch_id: null, title: 'Field visit', mission_type: 'Official Mission',
    from_date: new Date('2026-12-16'), to_date: new Date('2026-12-16'), status: 'todo',
  } as missions;
  const reviewer = { id: supervisor, email: 'reviewer@example.test', display_name: 'Supervisor' };
  const tx = {
    ...f.tx,
    approval_flow_assignments: { findMany: async ({ where }: { where: { module: string } }) => {
      assert.equal(where.module, 'mission');
      return [{ flow_id: 'flow', flow: { name: 'Field approval', steps: [
        { mode: 'AND', reviewers: [{ type: 'employee', target: supervisor }] },
        { mode: 'AND', reviewers: [{ type: 'employee', target: supervisor }] },
      ] } }];
    } },
    employees: { findFirst: async () => ({ id: owner }), findMany: async () => [reviewer] },
    user_role_assignments: { findMany: async () => [{ email: reviewer.email, user_id: actor(supervisor).userId }] },
    missions: {
      findFirst: async () => mission,
      update: async ({ data }: { data: Partial<missions> }) => Object.assign(mission, data),
      updateMany: async ({ where, data }: { where: { status: string }; data: Partial<missions> }) => {
        assert.equal(mission.status, where.status);
        Object.assign(mission, data);
        return { count: 1 };
      },
    },
  } as unknown as Prisma.TransactionClient;
  const prepared = await prepareRequestApproval(tx, { module: 'mission', employeeId: mission.employee_id, branchId: null, creator: actor(owner).userId });
  assert.ok(prepared);
  await startRequestApproval(tx, prepared, mission.id, { title: mission.title, fields: [] });
  mission.status = 'pending_approval';
  await assert.rejects(applyApprovalDecisionToModule(tx, f.current(), actor(owner), 'approve', 'Approved', 'Owner'), /cannot decide/);
  const firstStep = await applyApprovalDecisionToModule(tx, f.current(), actor(supervisor), 'approve', 'Approved', 'Supervisor');
  assert.equal(firstStep.status, 'pending');
  assert.equal(mission.status, 'pending_approval');
  const decision = await applyApprovalDecisionToModule(tx, f.current(), actor(supervisor), 'approve', 'Approved', 'Supervisor');
  assert.equal(decision.status, 'approved');
  assert.equal(mission.status, 'todo');
});

test('routes matching leave through Global Approval and records the outcome', async () => {
  for (const action of ['approve', 'reject', 'cancel'] as const) {
    const f = fixture();
    const leave = {
      id: finance, employee_id: owner, leave_type: 'Annual Leave', days: 1,
      start_date: new Date('2026-12-16'), end_date: new Date('2026-12-16'), reason: 'Vacation', status: 'pending',
    } as leave_requests;
    const employee = { id: owner, reports_to: supervisor, department: 'Finance' };
    const reviewer = { id: supervisor, email: 'reviewer@example.test', display_name: 'Supervisor' };
    const events: unknown[][] = [];
    const departments = ['Operations'];
    const tx = {
      ...f.tx,
      approval_flow_assignments: { findMany: async ({ where }: { where: { module: string } }) => {
        assert.equal(where.module, 'leave');
        return [{ departments, flow_id: 'flow', flow: { name: 'Leave policy', steps: [
          { number: 1, mode: 'AND', reviewers: [{ type: 'supervisor' }] },
          { number: 2, mode: 'AND', reviewers: [{ type: 'department_head', minimumLeaveDays: 2 }] },
        ] } }];
      } },
      employees: {
        findFirst: async ({ where }: { where: { id: string } }) => where.id === owner ? employee : reviewer,
        findMany: async () => [reviewer],
      },
      user_role_assignments: { findMany: async () => [{ email: reviewer.email, user_id: actor(supervisor).userId }] },
      leave_requests: {
        findFirst: async () => leave,
        updateMany: async ({ data }: { data: Partial<leave_requests> }) => { Object.assign(leave, data); return { count: 1 }; },
      },
      audit_logs: { create: async () => ({}) },
      $queryRaw: async () => [{ found: false }],
      $executeRaw: async (_sql: TemplateStringsArray, ...values: unknown[]) => { events.push(values); },
    } as unknown as Prisma.TransactionClient;
    const start = { module: 'leave', employeeId: leave.employee_id, branchId: null, creator: actor(owner).userId, leaveDays: leave.days } as const;
    assert.equal(await prepareRequestApproval(tx, start), null);
    departments[0] = 'Finance';
    const prepared = await prepareRequestApproval(tx, start);
    assert.ok(prepared);
    await startRequestApproval(tx, prepared, leave.id, { title: leave.leave_type, fields: [] });
    assert.equal(f.current().module, 'leave');
    assert.deepEqual(readApprovalState(f.current()).snapshot.stages.map(step => step.number), [1]);
    assert.deepEqual(f.notices.map(notice => notice.recipient_user_id), [actor(supervisor).userId]);
    await assert.rejects(applyApprovalDecisionToModule(tx, f.current(), actor(hr), action, 'Checked', 'HR'), /cannot decide|Only the requester/);
    const result = await applyApprovalDecisionToModule(tx, f.current(), actor(action === 'cancel' ? owner : supervisor), action, 'Checked', 'Employee');
    assert.equal(result.status, { approve: 'approved', reject: 'rejected', cancel: 'cancelled' }[action]);
    assert.equal(f.current().status, leave.status);
    assert.equal(f.notices.at(-1)?.recipient_user_id, actor(owner).userId);
    if (action === 'cancel') assert.match(leave.reason ?? '', /Cancelled by employee: Checked/);
    else assert.equal(events[0][3], action);
  }
});
const approved = (step: number, employeeId: string): FlowDecision => ({
  step, employeeId, action: 'approve', userId: actor(employeeId).userId, remark: 'Checked', at: new Date().toISOString(),
});

test('AND waits for each group, OR accepts one, and CC never counts as an approval step', () => {
  assert.deepEqual(findPendingApprovalStage(snapshot, []), { number: 1, userIds: [actor(supervisor).userId, actor(finance).userId] });
  assert.deepEqual(findPendingApprovalStage(snapshot, [approved(1, supervisor)]), { number: 1, userIds: [actor(finance).userId] });
  const firstStage = [approved(1, supervisor), approved(1, finance)];
  assert.equal(findPendingApprovalStage(snapshot, firstStage)?.number, 3);
  assert.equal(findPendingApprovalStage(snapshot, [...firstStage, approved(3, hr)]), null);
});

test('the saved flow notifies active recipients and ignores later template changes', async () => {
  const f = fixture();
  await startRequestApproval(f.tx, { flowId: 'flow', module: 'time_request', snapshot, requesterIds: [actor(owner).userId], employeeName: 'Owner', employeeId: owner, branchId: null }, 'request', { title: 'Time correction', fields: [] });
  assert.deepEqual(f.notices.map(notice => notice.recipient_user_id), [actor(supervisor).userId, actor(finance).userId, actor(cc).userId]);
  await assert.rejects(recordApprovalDecision(f.tx, f.current(), actor(hr), 'approve', 'Reviewed'), /cannot decide/);

  const stale = f.current();
  await recordApprovalDecision(f.tx, stale, actor(supervisor), 'approve', 'Reviewed');
  await assert.rejects(recordApprovalDecision(f.tx, stale, actor(finance), 'approve', 'Reviewed'), /changed/);
  assert.equal(f.notices.length, 3);
  await recordApprovalDecision(f.tx, f.current(), actor(finance), 'approve', 'Reviewed');
  assert.deepEqual(readApprovalState(f.current()).stage?.userIds, [actor(hr).userId, actor(cc).userId]);

  const result = await recordApprovalDecision(f.tx, f.current(), actor(hr), 'approve', 'Done');
  assert.equal(result.status, 'approved');
  assert.equal(f.current().status, 'approved');
  assert.deepEqual(f.notices.map(notice => notice.recipient_user_id).slice(3), [actor(hr).userId, actor(cc).userId, actor(owner).userId, actor(cc).userId]);
});

test('a final CC step is reached only after the two approval steps succeed', async () => {
  const ordered: FlowSnapshot = { name: 'Sequential approval', orderedCc: true, stages: [
    { number: 1, mode: 'AND', groups: [[member(supervisor)]] },
    { number: 2, mode: 'AND', groups: [[member(finance)]] },
    { number: 3, mode: 'CC', groups: [[member(cc)]] },
  ] };
  const prepared = {
    flowId: 'flow', module: 'time_request' as const, snapshot: ordered, requesterIds: [actor(owner).userId],
    employeeName: 'Owner', employeeId: owner, branchId: null,
  };
  for (const action of ['approve', 'reject'] as const) {
    const f = fixture();
    await startRequestApproval(f.tx, prepared, 'request', { title: 'Time correction', fields: [] });
    assert.deepEqual(f.notices.map(notice => notice.recipient_user_id), [actor(supervisor).userId]);
    await assert.rejects(recordApprovalDecision(f.tx, f.current(), actor(finance), 'approve', 'Too soon'), /cannot decide/);
    const first = await recordApprovalDecision(f.tx, f.current(), actor(supervisor), 'approve', 'Checked');
    assert.equal(first.nextStep, 2);
    assert.deepEqual(f.notices.map(notice => notice.recipient_user_id), [actor(supervisor).userId, actor(finance).userId]);
    const final = await recordApprovalDecision(f.tx, f.current(), actor(finance), action, 'Reviewed');
    assert.equal(final.status, action === 'approve' ? 'approved' : 'rejected');
    assert.equal(final.nextStep, null);
    assert.deepEqual(f.notices.slice(2).map(notice => notice.recipient_user_id),
      action === 'approve' ? [actor(owner).userId, actor(cc).userId] : [actor(owner).userId]);
  }
});

test('selects the matching Time Request scope and skips unresolved CC recipients', async () => {
  const employee = { id: owner, branch_id: null, reports_to: supervisor, department: 'Finance' };
  const reviewer = { id: supervisor, display_name: 'Supervisor', email: 'supervisor@example.test' };
  const tx = {
    approval_flow_assignments: { findMany: async ({ where }: { where: { module: string } }) => {
      assert.equal(where.module, 'time_request');
      const entry = { business_units: [], sites: [], positions: [], employee_types: [], flow_id: 'scoped', flow: {
        name: 'Policy', steps: [{ number: 7, mode: 'AND', reviewers: [{ type: 'supervisor' }] },
          { number: 3, mode: 'AND', reviewers: [{ type: 'supervisor' }] },
          { number: 9, mode: 'CC', reviewers: [{ type: 'department_head' }] }],
      } };
      return [{ ...entry, departments: ['Operations'] }, { ...entry, departments: ['Finance'] }];
    } },
    employees: { findFirst: async () => employee, findMany: async () => [reviewer] },
    user_role_assignments: { findMany: async () => [{ email: reviewer.email, user_id: actor(supervisor).userId }] },
  } as unknown as Prisma.TransactionClient;
  const result = await prepareRequestApproval(tx, { module: 'time_request', employeeId: owner, branchId: null, creator: actor(owner).userId });
  assert.equal(result?.flowId, 'scoped');
  assert.equal(result.snapshot.orderedCc, true);
  assert.deepEqual(result.snapshot.stages.map(stage => stage.number), [3, 7]);
  assert.equal(findPendingApprovalStage(result.snapshot, [])?.number, 3);
});

test('a CC reviewer on a Time Request makes the final decision, skipping remaining AND steps', async () => {
  const andFlow: FlowSnapshot = { name: 'And condition', stages: [
    { number: 1, mode: 'AND', groups: [[member(supervisor)]] },
    { number: 2, mode: 'AND', groups: [[member(finance)]] },
    { number: 3, mode: 'CC', groups: [[member(cc)]] },
  ] };
  const start = async (module: 'time_request' | 'leave') => {
    const f = fixture();
    await startRequestApproval(f.tx, {
      flowId: 'flow', module, snapshot: andFlow, requesterIds: [actor(owner).userId], reviewerRows: [],
      employeeName: 'Owner', employeeId: owner, branchId: null,
    }, 'request', { title: 'Time correction', fields: [] });
    return f;
  };

  const approved = await start('time_request');
  const result = await recordApprovalDecision(approved.tx, approved.current(), actor(cc), 'approve', 'Approved by HR');
  assert.equal(result.status, 'approved');
  assert.equal(result.byCc, true);
  assert.equal(result.step, 3);
  assert.equal(approved.current().status, 'approved');
  assert.ok(approved.notices.some(notice => notice.recipient_user_id === actor(supervisor).userId && /Approved/.test(notice.title)));

  const rejected = await start('time_request');
  assert.equal((await recordApprovalDecision(rejected.tx, rejected.current(), actor(cc), 'reject', 'Declined')).status, 'rejected');

  // Void: a CC closes the flow as cancelled and the waiting approver is told.
  const voided = await start('time_request');
  const state = readApprovalState(voided.current());
  assert.equal(getApprovalDecisionRole(voided.current(), state.snapshot, state.stage, actor(cc)), 'cc');
  assert.equal(getApprovalDecisionRole(voided.current(), state.snapshot, state.stage, actor(finance)), null);
  const cancel = await recordApprovalDecision(voided.tx, voided.current(), actor(cc), 'cancel', 'Duplicate request', true);
  assert.equal(cancel.status, 'cancelled');
  assert.ok(voided.notices.some(notice => notice.recipient_user_id === actor(supervisor).userId && /Cancelled/.test(notice.title)));

  const leave = await start('leave');
  await assert.rejects(recordApprovalDecision(leave.tx, leave.current(), actor(cc), 'reject', 'Declined'), /cannot decide/);
  assert.equal(leave.current().status, 'pending');
  const cancelled = await recordApprovalDecision(leave.tx, leave.current(), actor(owner), 'cancel', 'Correction no longer needed');
  assert.equal(cancelled.status, 'cancelled');
});

test('the employee a Time Request is for cannot decide it even when listed as CC', async () => {
  const f = fixture();
  await startRequestApproval(f.tx, {
    flowId: 'flow', module: 'time_request', reviewerRows: [], requesterIds: [actor(owner).userId],
    snapshot: { name: 'Self CC', stages: [
      { number: 1, mode: 'AND', groups: [[member(supervisor)]] },
      { number: 2, mode: 'CC', groups: [[member(owner)]] },
    ] },
    employeeName: 'Owner', employeeId: owner, branchId: null,
  }, 'request', { title: 'Time correction', fields: [] });
  await assert.rejects(recordApprovalDecision(f.tx, f.current(), actor(owner), 'approve', 'Self approve'), /cannot decide/);
  assert.equal(f.current().status, 'pending');
});

test('resolves phone accounts and auth.users fallbacks when user_role_assignments lacks user_id', async () => {
  const employee = { id: owner, branch_id: 'branch-1', reports_to: supervisor, head_of_department_id: finance, department: 'Ops', phone: null, email: null };
  const phoneSupervisor = { id: supervisor, display_name: 'Phone Sup', email: null, phone: '012 345 678' };
  const emailRoleHolder = { id: finance, display_name: 'Role Finance', email: 'finance@example.test', phone: null };
  const tx = {
    approval_flow_assignments: { findMany: async () => [{
      business_units: [], sites: [], departments: [], positions: [], employee_types: [], flow_id: 'flow-phone',
      flow: { name: 'Phone + Role', steps: [
        { number: 1, mode: 'AND', reviewers: [{ type: 'supervisor' }] },
        { number: 2, mode: 'AND', reviewers: [{ type: 'role', target: '9' }] },
      ] },
    }] },
    app_roles: { findFirst: async () => ({ id: BigInt(9), branch_id: null }) },
    employees: {
      findFirst: async () => employee,
      findMany: async ({ where }: any) => {
        if (where.id === supervisor) return [phoneSupervisor];
        if (where.OR?.some((clause: any) => clause.email?.in?.includes('finance@example.test'))) return [emailRoleHolder];
        return [];
      },
    },
    user_role_assignments: { findMany: async ({ where }: any) => {
      if (where.role_id === BigInt(9)) return [{ email: 'finance@example.test', user_id: null }];
      return [{ email: '012345678@phone.hrmsystem.local', user_id: 'user-phone-sup' }];
    } },
    users: { findMany: async () => [{ id: 'user-finance-only', email: 'finance@example.test', phone: null, banned_until: null }] },
  } as unknown as Prisma.TransactionClient;

  const result = await prepareRequestApproval(tx, { module: 'time_request', employeeId: owner, branchId: 'branch-1', creator: 'user-owner' });
  assert.deepEqual(result?.snapshot.stages.map(stage => stage.groups[0][0].userIds), [['user-phone-sup'], ['user-finance-only']]);
});

test('a supervisor who creates a Time Request for a member stays its approver; other modules exclude the creator', async () => {
  const memberEmployee = { id: owner, branch_id: null, reports_to: supervisor, head_of_department_id: finance, email: 'owner@example.test', phone: null };
  const people: Record<string, unknown> = {
    [supervisor]: { id: supervisor, display_name: 'Boss', email: 'boss@example.test', phone: null },
    [finance]: { id: finance, display_name: 'HOD', email: 'hod@example.test', phone: null },
  };
  const tx = {
    approval_flow_assignments: { findMany: async () => [{
      business_units: [], sites: [], departments: [], positions: [], employee_types: [], flow_id: 'flow-and',
      flow: { name: 'And condition', steps: [
        { number: 1, mode: 'AND', reviewers: [{ type: 'supervisor' }] },
        { number: 2, mode: 'AND', reviewers: [{ type: 'department_head' }] },
      ] },
    }] },
    employees: {
      findFirst: async () => memberEmployee,
      findMany: async ({ where }: any) => people[where.id] ? [people[where.id]] : [],
    },
    user_role_assignments: { findMany: async () => [
      { email: 'boss@example.test', user_id: actor(supervisor).userId },
      { email: 'hod@example.test', user_id: actor(finance).userId },
    ] },
  } as unknown as Prisma.TransactionClient;
  const stepsFor = async (module: 'time_request' | 'leave') =>
    (await prepareRequestApproval(tx, { module, employeeId: owner, branchId: null, creator: actor(supervisor).userId }))?.snapshot.stages
      .map(stage => [stage.number, stage.groups.flat().map(person => person.name)]);

  assert.deepEqual(await stepsFor('time_request'), [[1, ['Boss']], [2, ['HOD']]]);
  assert.deepEqual(await stepsFor('leave'), [[2, ['HOD']]]);
});

test('skips a self-only reviewer step when another approval step applies, and blocks self-only flows', async () => {
  const selfHodEmployee = { id: owner, branch_id: null, reports_to: supervisor, head_of_department_id: owner, department: 'Ops', email: 'owner@example.test', phone: null };
  const supEmployee = { id: supervisor, display_name: 'Boss', email: 'boss@example.test', phone: null };
  const makeTx = (steps: unknown[]) => ({
    approval_flow_assignments: { findMany: async () => [{
      business_units: [], sites: [], departments: [], positions: [], employee_types: [], flow_id: 'flow-self',
      flow: { name: 'Multi Step', steps },
    }] },
    employees: {
      findFirst: async () => selfHodEmployee,
      findMany: async ({ where }: any) => where.id === owner ? [selfHodEmployee] : [supEmployee],
    },
    user_role_assignments: { findMany: async () => [
      { email: 'owner@example.test', user_id: actor(owner).userId },
      { email: 'boss@example.test', user_id: actor(supervisor).userId },
    ] },
  } as unknown as Prisma.TransactionClient);

  const multi = await prepareRequestApproval(makeTx([
    { number: 1, mode: 'AND', reviewers: [{ type: 'supervisor' }] },
    { number: 2, mode: 'AND', reviewers: [{ type: 'department_head' }] },
  ]), { module: 'time_request', employeeId: owner, branchId: null, creator: actor(owner).userId });
  assert.deepEqual(multi?.snapshot.stages.map(stage => stage.number), [1]);

  await assert.rejects(
    prepareRequestApproval(makeTx([{ number: 1, mode: 'AND', reviewers: [{ type: 'department_head' }] }]), {
      module: 'time_request', employeeId: owner, branchId: null, creator: actor(owner).userId,
    }),
    /cannot approve your own request/,
  );

  const noAccountTx = {
    approval_flow_assignments: { findMany: async () => [{
      business_units: [], sites: [], departments: [], positions: [], employee_types: [], flow_id: 'flow-missing',
      flow: { name: 'Missing Account', steps: [{ number: 1, mode: 'AND', reviewers: [{ type: 'supervisor' }] }] },
    }] },
    employees: { findFirst: async () => selfHodEmployee, findMany: async () => [supEmployee] },
    user_role_assignments: { findMany: async () => [] },
    users: { findMany: async () => [] },
  } as unknown as Prisma.TransactionClient;
  await assert.rejects(
    prepareRequestApproval(noAccountTx, { module: 'time_request', employeeId: owner, branchId: null, creator: actor(owner).userId }),
    /Step 1 \(Line Supervisor\): reviewer has no active user account/,
  );
});

test('resolves line_manager/head_of_department text names and shared departments, and skips an unassigned head', async () => {
  const employee = {
    id: owner, branch_id: 'branch-1', reports_to: null, line_manager: 'Khoeurn Chem',
    head_of_department_id: null, head_of_department: null, department: 'Engineering',
    email: 'owner@example.test', phone: null,
  };
  const boss = { id: supervisor, display_name: 'Khoeurn Chem', email: 'boss@example.test', phone: null };
  const hod = { id: finance, display_name: 'HOD Lead', email: 'hod@example.test', phone: null };
  const tx = {
    approval_flow_assignments: { findMany: async () => [{
      business_units: [], sites: [], departments: [], positions: [], employee_types: [], flow_id: 'flow-names',
      flow: { name: 'Name Fallback', steps: [
        { number: 1, mode: 'AND', reviewers: [{ type: 'supervisor' }] },
        { number: 2, mode: 'AND', reviewers: [{ type: 'department_head' }] },
      ] },
    }] },
    departments: { findMany: async () => [{ head_of_department_id: null, head_of_department_name: 'HOD Lead' }] },
    employees: {
      findFirst: async () => employee,
      findMany: async ({ where }: any) => {
        if (where.id === supervisor) return [boss];
        if (where.id === finance) return [hod];
        const or = where.OR ?? [];
        if (or.some((clause: any) => clause.display_name?.equals === 'Khoeurn Chem')) return [{ id: supervisor }];
        if (or.some((clause: any) => clause.display_name?.equals === 'HOD Lead')) return [{ id: finance }];
        return [];
      },
    },
    user_role_assignments: { findMany: async () => [
      { email: 'boss@example.test', user_id: actor(supervisor).userId },
      { email: 'hod@example.test', user_id: actor(finance).userId },
    ] },
  } as unknown as Prisma.TransactionClient;

  const ok = await prepareRequestApproval(tx, { module: 'time_request', employeeId: owner, branchId: 'branch-1', creator: actor(owner).userId });
  assert.deepEqual(ok?.snapshot.stages.map(stage => stage.groups[0][0].employeeId), [supervisor, finance]);

  const missingHodTx = {
    ...tx,
    departments: { findMany: async () => [] },
  } as unknown as Prisma.TransactionClient;
  // Supervisor only: the Head of Department step is skipped, not an error.
  const supervisorOnly = await prepareRequestApproval(missingHodTx, { module: 'time_request', employeeId: owner, branchId: 'branch-1', creator: actor(owner).userId });
  assert.deepEqual(supervisorOnly?.snapshot.stages.map(stage => [stage.number, stage.groups[0][0].employeeId]), [[1, supervisor]]);

  // Neither assigned: nobody can approve, so the request is still blocked with a clear reason.
  const noneTx = {
    ...tx,
    departments: { findMany: async () => [] },
    employees: { ...(tx as any).employees, findFirst: async () => ({ ...employee, line_manager: null }) },
  } as unknown as Prisma.TransactionClient;
  await assert.rejects(
    prepareRequestApproval(noneTx, { module: 'time_request', employeeId: owner, branchId: 'branch-1', creator: actor(owner).userId }),
    /No approver found: this employee has no Line Supervisor or Head of Department assigned/,
  );
});

test('selects approval flow by employee leave_approval_condition and flow step modes, ignoring old Approval Condition filters', async () => {
  assert.deepEqual(assignmentSchema.parse({
    flow_id: owner, module: 'time_request', priority: 10,
    business_units: [], sites: [], departments: [], positions: [], employee_types: [], is_active: true,
  }).approval_conditions, []);
  // Deprecated filter: older clients may still send it, but it is never stored.
  assert.deepEqual(assignmentSchema.parse({
    flow_id: owner, module: 'time_request', priority: 10,
    business_units: [], sites: [], departments: [], positions: [], employee_types: [],
    approval_conditions: ['AND'], is_active: true,
  }).approval_conditions, []);
  assert.equal(assignmentSchema.safeParse({
    flow_id: owner, module: 'time_request', priority: 10,
    business_units: [], sites: [], departments: [], positions: [], employee_types: [],
    approval_conditions: ['INVALID'], is_active: true,
  }).success, false);

  const boss = { id: supervisor, display_name: 'Boss', email: 'boss@example.test', phone: null };
  const hod = { id: finance, display_name: 'HOD', email: 'hod@example.test', phone: null };
  const makeTx = (condition: string | null) => ({
    approval_flow_assignments: { findMany: async () => [
      {
        priority: 1, flow_id: 'flow-and', approval_conditions: ['OR'],
        business_units: [], sites: [], departments: [], positions: [], employee_types: [],
        flow: { name: 'And condition', steps: [
          { number: 1, mode: 'AND', reviewers: [{ type: 'supervisor' }] },
          { number: 2, mode: 'AND', reviewers: [{ type: 'department_head' }] },
        ] },
      },
      {
        priority: 2, flow_id: 'flow-or', approval_conditions: ['AND'],
        business_units: [], sites: [], departments: [], positions: [], employee_types: [],
        flow: { name: 'Or condition', steps: [
          { number: 1, mode: 'OR', reviewers: [{ type: 'supervisor' }, { type: 'department_head' }] },
        ] },
      },
    ] },
    employees: {
      findFirst: async () => ({
        id: owner, branch_id: null, reports_to: supervisor, head_of_department_id: finance,
        leave_approval_condition: condition, email: 'owner@example.test', phone: null,
      }),
      findMany: async ({ where }: any) => where.id === supervisor ? [boss] : where.id === finance ? [hod] : [],
    },
    user_role_assignments: { findMany: async () => [
      { email: 'boss@example.test', user_id: actor(supervisor).userId },
      { email: 'hod@example.test', user_id: actor(finance).userId },
    ] },
  } as unknown as Prisma.TransactionClient);

  const andResult = await prepareRequestApproval(makeTx('AND'), { module: 'time_request', employeeId: owner, branchId: null, creator: actor(owner).userId });
  assert.equal(andResult?.flowId, 'flow-and');
  assert.equal(andResult?.snapshot.name, 'And condition');

  const orResult = await prepareRequestApproval(makeTx('OR'), { module: 'time_request', employeeId: owner, branchId: null, creator: actor(owner).userId });
  assert.equal(orResult?.flowId, 'flow-or');
  assert.equal(orResult?.snapshot.name, 'Or condition');

  const defaultOrResult = await prepareRequestApproval(makeTx(null), { module: 'time_request', employeeId: owner, branchId: null, creator: actor(owner).userId });
  assert.equal(defaultOrResult?.flowId, 'flow-or');
});

test('the employee AND/OR setting picks the flow by its step modes', async () => {
  const boss = { id: supervisor, display_name: 'Boss', email: 'boss@example.test', phone: null };
  const hod = { id: finance, display_name: 'HOD', email: 'hod@example.test', phone: null };
  const orAssignment = {
    priority: 2, flow_id: 'flow-or', approval_conditions: [],
    business_units: [], sites: [], departments: [], positions: [], employee_types: [],
    flow: { name: 'Or condition', steps: [
      { number: 1, mode: 'OR', reviewers: [{ type: 'supervisor' }, { type: 'department_head' }] },
      { number: 3, mode: 'CC', reviewers: [{ type: 'employee', target: hr }] },
    ] },
  };
  const andAssignment = {
    priority: 100, flow_id: 'flow-and', approval_conditions: [],
    business_units: [], sites: [], departments: [], positions: [], employee_types: [],
    flow: { name: 'And condition', steps: [
      { number: 1, mode: 'AND', reviewers: [{ type: 'supervisor' }] },
      { number: 2, mode: 'AND', reviewers: [{ type: 'department_head' }] },
    ] },
  };
  const makeTx = (condition: string | null, assigned: unknown[]) => ({
    approval_flow_assignments: { findMany: async () => assigned },
    employees: {
      findFirst: async () => ({
        id: owner, branch_id: null, reports_to: supervisor, head_of_department_id: finance,
        leave_approval_condition: condition, email: 'owner@example.test', phone: null,
      }),
      findMany: async ({ where }: any) => where.id === supervisor ? [boss] : where.id === finance ? [hod] : [],
    },
    user_role_assignments: { findMany: async () => [
      { email: 'boss@example.test', user_id: actor(supervisor).userId },
      { email: 'hod@example.test', user_id: actor(finance).userId },
    ] },
  } as unknown as Prisma.TransactionClient);
  const flowFor = async (condition: string | null, assigned: unknown[]) =>
    (await prepareRequestApproval(makeTx(condition, assigned), { module: 'time_request', employeeId: owner, branchId: null, creator: actor(owner).userId }))?.flowId;

  // The OR flow has the lower order number, yet an AND employee still gets the AND flow.
  assert.equal(await flowFor('AND', [orAssignment, andAssignment]), 'flow-and');
  assert.equal(await flowFor('OR', [orAssignment, andAssignment]), 'flow-or');
  assert.equal(await flowFor(null, [andAssignment, orAssignment]), 'flow-or');
  // With only one flow assigned, every employee falls back to it.
  assert.equal(await flowFor('OR', [andAssignment]), 'flow-and');
});
