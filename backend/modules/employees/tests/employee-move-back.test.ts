import assert from 'node:assert/strict';
import test from 'node:test';

const id = '00000000-0000-4000-8000-000000000001';
let current = 'inactive';
let exitCalls: Array<{ where: { employee_id: string }; data: { status: string } }> = [];
let notes: string[] = [];
const db = {
  employees: {
    findFirst: async () => ({ id, branch_id: null, status: current, hiring_status: null, al_confirmed_at: null, start_date: null, join_date: null }),
    updateMany: async () => ({ count: 1 }),
    update: async ({ data }: { data: object }) => ({ id, ...data }),
  },
  employee_exits: { updateMany: async (args: typeof exitCalls[number]) => { exitCalls.push(args); return { count: 1 }; } },
  employee_movements: { findFirst: async () => null },
  audit_logs: { create: async ({ data }: { data: { description: string } }) => { notes.push(data.description); } },
  $executeRaw: async () => 0,
  $queryRaw: async () => [],
  $transaction: async (work: (tx: unknown) => Promise<unknown>) => work(db),
};
(globalThis as unknown as { prisma: unknown }).prisma = db;
const { EmployeeService } = await import('../services/employee.service.js');
const { EmployeeMutationService } = await import('../services/employee-mutation.service.js');
const access = { global: true, hasModule: true, branchId: null, employeeId: null } as never;
const reset = (status: string) => { current = status; exitCalls = []; notes = []; };
const setStatus = (status: string) => new EmployeeService().updateStatus(id, status, access, { name: 'HR', role: 'HR' });
const edit = (data: Record<string, unknown>) => new EmployeeMutationService().updateEmployee({ user: { id } } as never, id, null, data);

test('moving an exited employee back closes the exit', async () => {
  reset('inactive');
  await setStatus('active');
  assert.equal(exitCalls.length, 1);
  assert.equal(exitCalls[0].where.employee_id, id);
  assert.equal(exitCalls[0].data.status, 'cancelled');
  assert.match(notes[0], /closed 1 exit record/);
});

test('an employee already active with an exit left open can still be cleared', async () => {
  reset('active');
  await setStatus('active');
  assert.equal(exitCalls.length, 1);
});

test('exiting or suspending an employee keeps the exit', async () => {
  for (const status of ['inactive', 'suspended']) {
    reset('active');
    await setStatus(status);
    assert.equal(exitCalls.length, 0);
  }
});

test('editing an employee closes the exit only when they return to work', async () => {
  reset('inactive');
  await edit({ status: 'active' });
  assert.equal(exitCalls.length, 1);
  reset('active');
  await edit({ status: 'active' });
  assert.equal(exitCalls.length, 0);
  reset('inactive');
  await edit({ position: 'Developer' });
  assert.equal(exitCalls.length, 0);
});
