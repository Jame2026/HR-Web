import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCheckoutFields,
  buildCheckoutNotes,
  clockInSecondsForRecord,
  secondsOf,
  timeOfDay,
  zonedInstant,
} from '../../modules/attendance/services/self-checkout-helpers.js';

test('secondsOf and clockInSecondsForRecord convert timestamps cleanly', () => {
  assert.equal(secondsOf('08:33:15'), 8 * 3600 + 33 * 60 + 15);
  assert.equal(clockInSecondsForRecord(new Date('1970-01-01T08:07:05.000Z'), '08:07'), 8 * 3600 + 7 * 60 + 5);
  assert.equal(clockInSecondsForRecord('08:07:00', '08:07'), 8 * 3600 + 7 * 60);
  assert.equal(clockInSecondsForRecord(null, null), null);
});

test('zonedInstant converts wall-clock time to UTC in Asia/Phnom_Penh', () => {
  const instant = zonedInstant('2026-12-14', '08:07:00', 'Asia/Phnom_Penh');
  assert.equal(instant.toISOString(), '2026-12-14T01:07:00.000Z');
});

test('buildCheckoutNotes joins active outside, outside checkout, and early reason lines', () => {
  const officeClosingOutside = buildCheckoutNotes({
    existingNotes: 'Existing note',
    activeOutsideId: 'out-1',
    outside: undefined,
    checkoutTime: '17:05:00',
    earlyMinutes: 0,
    reason: '',
  });
  assert.equal(
    officeClosingOutside,
    'Existing note\n[Work location] Office + Outside\n[Checkout location] Office\nOutside session out-1 ended at office 17:05:00',
  );

  const outsideNotes = buildCheckoutNotes({
    existingNotes: null,
    activeOutsideId: null,
    outside: {
      latitude: 11.56,
      longitude: 104.9,
      accuracy: 10,
      reason: 'Client  visit',
      attachment: { name: 'proof.pdf', url: 'https://s3/proof.pdf' },
    },
    checkoutTime: '15:30:00',
    earlyMinutes: 90,
    reason: 'Field completion',
  });
  assert.equal(
    outsideNotes,
    '[Checkout location] Outside\nOutside checkout reason: Client visit\nOutside checkout location: 11.56, 104.9\nOutside checkout evidence: https://s3/proof.pdf\nOutside checkout attachment: proof.pdf\nEarly checkout reason: Field completion',
  );
  assert.equal(buildCheckoutNotes({ existingNotes: null, activeOutsideId: null, outside: undefined, checkoutTime: '17:00:00', earlyMinutes: 0, reason: '' }), null);
});

test('buildCheckoutFields attaches outside vs office metadata cleanly', () => {
  const checkoutTime = timeOfDay('15:30:00');
  const outsideFields = buildCheckoutFields({
    checkoutTime,
    hours: 7.5,
    earlyMinutes: 0,
    notes: '[Checkout location] Outside',
    input: { latitude: 11.56, longitude: 104.9 },
    activeOutsideId: null,
    outside: {
      latitude: 11.56,
      longitude: 104.9,
      accuracy: 12,
      reason: 'Done',
      attachment: { name: 'a.jpg', url: 'https://s3/a.jpg' },
    },
    reason: '',
  });
  assert.deepEqual(outsideFields, {
    clock_out: checkoutTime,
    hours_worked: 7.5,
    early_leave_minutes: 0,
    notes: '[Checkout location] Outside',
    current_status: 'checked_out',
    clock_out_latitude: 11.56,
    clock_out_longitude: 104.9,
    clock_out_accuracy_m: 12,
    clock_out_branch_id: null,
    early_checkout_reason: null,
  });

  const officeFields = buildCheckoutFields({
    checkoutTime,
    hours: 8,
    earlyMinutes: 0,
    notes: null,
    input: { latitude: 11.55, longitude: 104.92, accuracy: 8 },
    activeOutsideId: 'out-1',
    outside: undefined,
    reason: 'Wrap up',
  });
  assert.equal(officeFields.clock_out_accuracy_m, 8);
  assert.equal(officeFields.early_checkout_reason, 'Wrap up');
});
