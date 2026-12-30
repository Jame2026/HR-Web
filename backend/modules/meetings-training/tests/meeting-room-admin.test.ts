import assert from 'node:assert/strict';
import test from 'node:test';
import { createMeetingRoomAdminService, type RoomCaller } from '../meeting-rooms/services/meeting-room-admin.service.js';
import { MAX_IMAGE_BYTES } from '../shared/stored-image.js';

const manager: RoomCaller = { global: false, hasModule: true, branchId: 'a', employeeId: 'me', canManage: true };
const png = Buffer.from('89504e470d0a1a0a00000000', 'hex');
const audit = () => ({});
const input = { name: 'Room', capacity: 4, floor: 1, color: '#000000', amenities: [], branch_id: 'a' };

function harness(extra: object = {}) {
  const room = { id: 'r1', name: 'Room', branch_id: 'a', booking_scope: 'branch', image_url: 'public/meeting-rooms/r1/old.png', ...extra };
  const put: string[] = []; const deleted: string[] = []; const writes: any[] = []; const queries: any[] = []; const notified: any[] = [];
  const db: any = {
    meeting_rooms: {
      findFirst: async () => room,
      create: async (args: any) => { writes.push(args); return { id: 'r1' }; },
      update: async (args: any) => { writes.push(args); },
      updateMany: async (args: any) => { writes.push(args); return { count: 1 }; },
    },
    room_bookings: {
      findMany: async (args: any) => { queries.push(args); return [{ id: 'b1' }, { id: 'b2' }]; },
      updateMany: async ({ where }: any) => ({ count: where.id.in.length }),
    },
    audit_logs: { create: async () => ({}), createMany: async () => ({}) },
    $transaction: async (work: any) => work(db),
  };
  const service = createMeetingRoomAdminService({
    db, storage: { putObject: async (key) => { put.push(key); }, deleteObject: async (key) => { deleted.push(key); } },
    notify: async (bookings) => { notified.push(...bookings); }, resolveUrl: async (stored) => stored,
    now: () => new Date('2030-01-01T20:30:00.000Z'),
  });
  return { service, put, deleted, writes, queries, notified };
}

test('a branch manager cannot open a room company-wide or touch another branch', async () => {
  const own = harness();
  await assert.rejects(own.service.create(manager, { ...input, booking_scope: 'company' }, audit), { statusCode: 403 });
  await assert.rejects(own.service.update(manager, 'r1', { booking_scope: 'company' }, audit), { statusCode: 403 });
  await assert.rejects(own.service.create(manager, { ...input, branch_id: 'b' }, audit), { statusCode: 403 });
  await assert.rejects(own.service.update(manager, 'r1', { branch_id: 'b' }, audit), { statusCode: 403 });
  const other = harness({ branch_id: 'b' });
  await assert.rejects(other.service.update(manager, 'r1', { name: 'Mine' }, audit), { statusCode: 403 });
  await assert.rejects(other.service.deactivate(manager, 'r1', 'me', audit), { statusCode: 403 });
  assert.equal(own.writes.length + other.writes.length, 0);
});

test('a photo of the wrong type or over 5 MB is rejected', async () => {
  const { service, put, deleted } = harness();
  await assert.rejects(service.setPhoto(manager, 'r1', Buffer.from('GIF89a'), audit), { statusCode: 400 });
  await assert.rejects(service.setPhoto(manager, 'r1', Buffer.concat([png, Buffer.alloc(MAX_IMAGE_BYTES)]), audit), { statusCode: 413 });
  assert.deepEqual([put, deleted], [[], []]);
});

test('replacing a photo deletes the old stored one', async () => {
  const { service, put, deleted } = harness();
  await service.setPhoto(manager, 'r1', png, audit);
  assert.equal(put.length, 1);
  assert.deepEqual(deleted, ['public/meeting-rooms/r1/old.png']);
});

test('deactivating cancels only future pending or approved bookings and returns the count', async () => {
  const { service, queries, notified } = harness();
  assert.deepEqual(await service.deactivate(manager, 'r1', 'me', audit), { cancelled: 2 });
  assert.equal(notified.length, 2);
  // 20:30 UTC is 03:30 the next day in Phnom Penh.
  const today = new Date('2030-01-02T00:00:00.000Z');
  assert.deepEqual(queries[0].where, {
    room_id: 'r1', deleted_at: null, status: { in: ['pending', 'approved'] },
    OR: [{ date: { gt: today } }, { date: today, start_time: { gt: new Date('1970-01-01T03:30:00.000Z') } }],
  });
});
