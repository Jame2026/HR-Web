import assert from 'node:assert/strict';
import test from 'node:test';
import { databaseConflictMessage } from '../../../utils/database-conflict.js';
import { assertRoomBookable, bookableRoomsWhere, roomBookableBy, scopeForBranch } from '../shared/room-rules.js';
import { courseBookingWhere } from '../training/services/training-room-booking.service.js';

const branchOnly = { branch_id: 'a', booking_scope: 'branch' };
const shared = { branch_id: 'a', booking_scope: 'company' };

test('a branch-only room is for its branch; a shared room is for everyone', () => {
  assert.deepEqual(['a', 'b', null].map((branch) => roomBookableBy(branchOnly, branch)), [true, false, true]);
  assert.equal(roomBookableBy(shared, 'b'), true);
  assert.throws(() => assertRoomBookable(branchOnly, 'b'), /only for its own branch/);
  assert.deepEqual(bookableRoomsWhere('b'), { OR: [{ booking_scope: 'company' }, { branch_id: 'b' }] });
  assert.deepEqual(bookableRoomsWhere(null), {});
  assert.deepEqual([scopeForBranch('a'), scopeForBranch(null)], ['branch', 'company']);
});

test('a deactivated room cannot be booked', () => {
  assert.throws(() => assertRoomBookable({ ...shared, deactivated_at: new Date() }, null), /no longer in use/);
});

test('database conflicts become readable messages', () => {
  const overlap = new Error('conflicting key value violates exclusion constraint "room_bookings_no_overlap"');
  assert.match(databaseConflictMessage(overlap)!, /already booked/);
  assert.match(databaseConflictMessage(Object.assign(new Error('Raw query failed'), { meta: { code: '23P01' } }))!, /already booked/);
  assert.match(databaseConflictMessage(new Error('meeting_rooms_branch_name_active_key'))!, /name already exists/);
  assert.equal(databaseConflictMessage(new Error('connection refused')), null);
});

test('course bookings match by ID, and by title only when unlinked', () => {
  const where = courseBookingWhere({ id: 'c1', title: 'Safety', branch_id: null });
  assert.deepEqual(where.OR[0], { training_course_id: 'c1' });
  assert.deepEqual(where.OR[1], { training_course_id: null, title: '🎓 Training: Safety' });
});
