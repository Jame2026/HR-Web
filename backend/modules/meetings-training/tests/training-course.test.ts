import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeRequest } from '../../../middleware/security/sanitize.middleware.js';
import { courseBody } from '../training/training-course.validator.js';
import { createTrainingCoverService, MAX_COVER_BYTES } from '../training/services/training-course-cover.service.js';
import { createTrainingCourseService } from '../training/services/training-course.service.js';
import { createTrainingEnrollmentService } from '../training/services/training-enrollment.service.js';
import type { TrainingCaller } from '../training/services/training.service.js';

const manager: TrainingCaller = { global: false, hasModule: true, branchId: 'a', employeeId: 'me' };
const png = Buffer.from('89504e470d0a1a0a00000000', 'hex');
const course = (branch_id: string | null, extra: object = {}) => ({
  id: 'c1', title: 'Safety', branch_id, finish_by: null, cover_image_url: null, training_enrollments: [], ...extra,
});

test('branch manager enrolls only own-branch staff in a company-wide course, without setting its date', async () => {
  const wheres: any[] = [];
  let courseWrites = 0;
  const db: any = {
    training_courses: { findFirst: async () => course(null), updateMany: async () => { courseWrites += 1; } },
    employees: { findMany: async ({ where }: any) => { wheres.push(where); return where.id.in.filter((id: string) => id === 'mine').map((id: string) => ({ id })); } },
    training_enrollments: { updateMany: async () => ({ count: 0 }), findMany: async () => [], createMany: async ({ data }: any) => ({ count: data.length }) },
    $queryRaw: async () => [],
    $transaction: async (work: any) => work(db),
  };
  const service = createTrainingEnrollmentService(db);
  assert.equal((await service.enroll(manager, 'c1', { employeeIds: ['mine'], finishBy: '2030-01-01' })).enrolled, 1);
  assert.deepEqual(wheres[0].AND, [{ branch_id: 'a' }]);
  assert.equal(courseWrites, 0);
  await assert.rejects(service.enroll(manager, 'c1', { employeeIds: ['other'] }), { statusCode: 403 });
  await assert.rejects(service.enroll({ ...manager, hasModule: false }, 'c1', { employeeIds: ['mine'] }), { statusCode: 403 });
});

const input = {
  title: 'Safety', category: 'Compliance' as const, branchId: 'a', date: '2099-01-01',
  startTime: '09:00', endTime: '10:30', locationType: 'offsite' as const, location: 'Hall 1',
};

test('course input validation', () => {
  const uuidInput = { ...input, branchId: null };
  assert.equal(courseBody.safeParse(uuidInput).success, true);
  for (const bad of [
    { title: ' ' }, { endTime: '09:00' }, { category: 'Other' }, { location: '' }, { extra: 1 },
    { locationType: 'online', location: 'ftp://x' }, { locationType: 'room' },
  ]) assert.equal(courseBody.safeParse({ ...uuidInput, ...bad }).success, false, JSON.stringify(bad));
});

test('course save enforces branch and past-date rules and derives server fields', async () => {
  let created: any;
  const db: any = {
    employees: { findFirst: async () => ({ first_name: 'Ann', last_name: 'Lee' }) },
    branches: { findFirst: async () => ({ id: 'a' }) },
    training_courses: { create: async ({ data }: any) => { created = data; return { id: 'c1', ...data }; } },
    $queryRaw: async () => [],
    $transaction: async (work: any) => work(db),
  };
  const service = createTrainingCourseService(db);
  const req: any = { user: { id: 'u' } };
  await assert.rejects(service.save(req, manager, { ...input, branchId: null }), { statusCode: 403 });
  await assert.rejects(service.save(req, manager, { ...input, branchId: 'b' }), { statusCode: 403 });
  await assert.rejects(service.save(req, manager, { ...input, date: '2000-01-01' }), { statusCode: 400 });
  await service.save(req, manager, input);
  assert.deepEqual(
    [created.duration_hours, created.format, created.status, created.created_by_name],
    [1.5, 'in_person', 'active', 'Ann Lee'],
  );
});

function coverHarness(cover_image_url: string | null) {
  const put: string[] = []; const deleted: string[] = []; const saved: any[] = [];
  const db: any = { training_courses: { findFirst: async () => course('a', { cover_image_url }), update: async ({ data }: any) => saved.push(data) } };
  const service = createTrainingCoverService(db, { putObject: async (key) => { put.push(key); }, deleteObject: async (key) => { deleted.push(key); } });
  return { service, put, deleted, saved };
}

test('cover rejects wrong types and oversized files', async () => {
  const { service, put } = coverHarness(null);
  await assert.rejects(service.set(manager, 'c1', Buffer.from('GIF89a')), { statusCode: 400 });
  await assert.rejects(service.set(manager, 'c1', {}), { statusCode: 400 });
  await assert.rejects(service.set(manager, 'c1', Buffer.concat([png, Buffer.alloc(MAX_COVER_BYTES)])), { statusCode: 413 });
  assert.equal(put.length, 0);
});

test('replacing or removing a cover deletes the old object', async () => {
  const old = 'public/training-covers/c1/old.png';
  const replace = coverHarness(old);
  await replace.service.set(manager, 'c1', png);
  assert.equal(replace.saved[0].cover_image_url, replace.put[0]);
  assert.deepEqual(replace.deleted, [old]);
  const remove = coverHarness(old);
  await remove.service.remove(manager, 'c1');
  assert.equal(remove.saved[0].cover_image_url, null);
  assert.deepEqual(remove.deleted, [old]);
});

test('request sanitizing leaves binary bodies alone', () => {
  const req: any = { body: png };
  sanitizeRequest(req, {} as any, () => {});
  assert.equal(req.body, png);
});
