import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formFrom, formPayload, validateForm } from '../src/features/biometric-devices/terminal/clock-locations/model.ts';

const existing = [{ id: 'a', branch_id: 'b1', name: 'Main Gate', geofence_radius_m: 5000 }];
const form = (changes) => ({ ...formFrom(null, 'b1'), name: 'New', clock_in_type: 'face', ...changes });
const errors = (changes, editing = null) => validateForm(form(changes), existing, editing);

test('clock location form rules', () => {
  assert.deepEqual(errors({}), {});
  assert.equal(errors({ name: ' main gate ' }).name, 'This BU already has a location with this name.');
  assert.deepEqual(errors({ name: 'Main Gate', branch_id: 'b2' }), {});
  assert.equal(errors({ clock_in_type: '' }).clock_in_type, 'Choose how employees clock in.');
  assert.equal(errors({ clock_in_type: 'phone' }).latitude, 'Phone clock-in needs a GPS position.');
  assert.deepEqual(errors({ clock_in_type: 'phone', latitude: '11.55', longitude: '104.92' }), {});
  assert.equal(errors({ latitude: '104.92', longitude: '11.55' }).latitude, 'Latitude and longitude look swapped.');
  assert.equal(errors({ latitude: '11.55' }).longitude, 'Fill in latitude and longitude together.');
  assert.equal(errors({ radius: '5000' }).radius, 'Radius must be between 20 and 1000 metres.');
  // An older out-of-range radius that is not changed does not block saving.
  assert.deepEqual(errors({ name: 'Main Gate', radius: '5000' }, existing[0]), {});
  assert.deepEqual(formPayload(form({ name: ' Gate ', latitude: '1', longitude: '2' })).name, 'Gate');
  assert.equal(formPayload(form({})).latitude, null);
});
