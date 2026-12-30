import assert from 'node:assert/strict';
import test from 'node:test';
import { canManageCourse, canSeeCourse, catalogStats, courseScopeWhere, replaceDescription, stripScheduleMeta, summarizeCourse } from '../training/training-rules.js';
import { createTrainingEnrollmentService } from '../training/services/training-enrollment.service.js';
import { createTrainingService, type TrainingCaller, type TrainingDb } from '../training/services/training.service.js';

const manager: TrainingCaller = { global: false, hasModule: true, branchId: 'a', employeeId: 'me' };
const staff: TrainingCaller = { ...manager, hasModule: false };
const admin: TrainingCaller = { global: true, hasModule: true, branchId: null, employeeId: null };

const enrollment = (employee_id: string, status: string, progress = 0, due: string | null = null) => ({
  employee_id, status, progress, certificate_issued: status === 'completed', due_date: due ? new Date(due) : null,
});

/** In-memory stand-in for the Prisma delegates the services use. */
function stubDb(branchId: string | null, options: { enrolled?: string[]; raced?: number } = {}) {
  const calls: Record<string, any[]> = { created: [], finishBy: [], learners: [] };
  const employees = [{ id: 'e1', branch_id: 'a' }, { id: 'e2', branch_id: 'a' }, { id: 'e3', branch_id: 'b' }];
  const course = {
    id: 'c1', branch_id: branchId, finish_by: null, title: 'Safety', duration_hours: null,
    training_enrollments: (options.enrolled ?? []).map((id) => enrollment(id, 'enrolled')),
  };
  const db = {
    training_courses: {
      findFirst: async () => course,
      updateMany: async (args: any) => { calls.finishBy.push(args); return { count: 1 }; },
    },
    employees: {
      findMany: async ({ where }: any) => employees.filter((row) => where.id.in.includes(row.id)
        && where.AND.every((rule: any) => rule.branch_id === row.branch_id)),
    },
    training_enrollments: {
      updateMany: async () => ({ count: 0 }),
      findMany: async (args: any) => { calls.learners.push(args); return (options.enrolled ?? []).map((employee_id) => ({ employee_id })); },
      createMany: async ({ data }: any) => { calls.created.push(...data); return { count: data.length - (options.raced ?? 0) }; },
    },
    $queryRaw: async () => [],
    $transaction: async (work: (tx: unknown) => unknown) => work(db),
  };
  return { db: db as unknown as TrainingDb, calls };
}

test('visibility is company-wide or own branch; company-wide writes need a global caller', () => {
  assert.deepEqual([null, 'a', 'b'].map((branch) => canSeeCourse(manager, branch)), [true, true, false]);
  assert.deepEqual([null, 'a', 'b'].map((branch) => canManageCourse(manager, branch)), [false, true, false]);
  assert.equal(canManageCourse(staff, 'a'), false);
  assert.equal(canManageCourse(admin, null), true);
  assert.deepEqual(courseScopeWhere(manager, 'b'), { OR: [{ branch_id: null }, { branch_id: 'a' }] });
  assert.deepEqual(courseScopeWhere(admin, 'b'), { OR: [{ branch_id: null }, { branch_id: 'b' }] });
  assert.deepEqual(courseScopeWhere(admin), {});
});

test('a hidden course reads as not found', async () => {
  await assert.rejects(createTrainingService(stubDb('b').db).course(manager, 'c1'), /not found/);
});

test('cross-branch enrollment rejects the whole request', async () => {
  const { db, calls } = stubDb('a');
  const service = createTrainingEnrollmentService(db);
  await assert.rejects(service.enroll(manager, 'c1', { employeeIds: ['e1', 'e3'] }), /cannot be enrolled/);
  await assert.rejects(createTrainingEnrollmentService(stubDb('b').db).enroll(manager, 'c1', { employeeIds: ['e3'] }), /not found/);
  await assert.rejects(createTrainingEnrollmentService(stubDb(null).db).enroll(manager, 'c1', { employeeIds: ['e3'] }), /cannot be enrolled/);
  assert.equal(calls.created.length, 0);
});

test('duplicates are skipped and finishBy becomes the due date', async () => {
  const { db, calls } = stubDb('a', { enrolled: ['e1'] });
  const result = await createTrainingEnrollmentService(db).enroll(manager, 'c1', { employeeIds: ['e1', 'e2', 'e2'], finishBy: '2027-01-31' });
  assert.deepEqual(result, { enrolled: 1, skipped: 1, branchId: 'a' });
  assert.deepEqual(calls.created.map((row) => [row.employee_id, row.due_date.toISOString().slice(0, 10)]), [['e2', '2027-01-31']]);
  assert.equal(calls.finishBy[0].where.finish_by, null);
  const raced = await createTrainingEnrollmentService(stubDb('a', { raced: 1 }).db).enroll(manager, 'c1', { employeeIds: ['e2'] });
  assert.deepEqual([raced.enrolled, raced.skipped], [0, 1]);
});

test('learners without the module only query their own row', async () => {
  const { db, calls } = stubDb('a');
  await createTrainingService(db).learners(staff, 'c1', { filter: 'all', page: 1, pageSize: 20 });
  assert.equal(calls.learners[0].where.employee_id, 'me');
});

test('calculations ignore dropped and deleted enrollments', () => {
  const rows = [
    enrollment('e1', 'completed', 100, '2027-01-01'),
    enrollment('e2', 'enrolled', 40, '2027-03-01'),
    enrollment('e2', 'enrolled', 0, '2027-02-01'),
    enrollment('e3', 'dropped', 90),
    { ...enrollment('e4', 'enrolled', 90), deleted_at: new Date() },
  ];
  assert.deepEqual(catalogStats(rows), { activeLearners: 1, completions: 1, certificates: 1, averageProgress: 47 });
  assert.deepEqual(summarizeCourse(rows, null), {
    enrolled: 3, unfinished: 2, progress: 47, completed: false, finishBy: '2027-02-01', breakdown: { finished: 1, inProgress: 1, notStarted: 1 },
  });
  assert.equal(summarizeCourse(rows, new Date('2027-05-05')).finishBy, '2027-05-05');
  assert.equal(summarizeCourse([], null).completed, false);
});

test('the hidden schedule comment is stripped and survives an edit', () => {
  const meta = '<!--SCHEDULE_META:{"days":[1]}-->';
  assert.equal(stripScheduleMeta(`Old text\n${meta}`), 'Old text');
  assert.equal(replaceDescription(`Old text\n${meta}`, 'New'), `New\n${meta}`);
  assert.equal(replaceDescription(null, 'New'), 'New');
});
