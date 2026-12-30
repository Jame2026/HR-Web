import assert from 'node:assert/strict';
import test from 'node:test';

(globalThis as unknown as { prisma: unknown }).prisma = {};
const { assertSiteValues, siteChanges } = await import('../services/work-site-rules.js');
const { locationStatus } = await import('../../attendance/integrations/biometric/clock-locations.js');
const { metresBetween } = await import('../../attendance/services/punch-position.js');

test('position rules', () => {
  const gps = { latitude: 11.5564, longitude: 104.9282 };
  assert.doesNotThrow(() => assertSiteValues({ clock_in_type: 'face' }));
  assert.doesNotThrow(() => assertSiteValues({ clock_in_type: 'phone', ...gps, geofence_radius_m: 100 }));
  assert.throws(() => assertSiteValues({ clock_in_type: 'phone' }), /GPS position/);
  assert.throws(() => assertSiteValues({ latitude: 11.5 }), /together/);
  assert.throws(() => assertSiteValues({ ...gps, geofence_radius_m: 5000 }), /between 20 and 1000/);
  // An older radius outside the range does not block editing other fields.
  assert.doesNotThrow(() => assertSiteValues({ geofence_radius_m: 5000 }, { geofence_radius_m: 5000 }));
  assert.throws(() => assertSiteValues({ clock_in_type: 'phone' }, { latitude: null, longitude: null }), /GPS position/);
});

test('status labels come only from what is known', () => {
  const now = Date.parse('2026-01-01T12:00:00Z');
  const base = { status: 'active', clock_in_type: 'face', latitude: null, longitude: null };
  const ago = (minutes: number) => new Date(now - minutes * 60_000);
  assert.equal(locationStatus({ ...base, status: 'disabled' }, [ago(1)], 60, now), 'off');
  assert.equal(locationStatus(base, [], 60, now), 'no_device');
  assert.equal(locationStatus(base, [ago(10), ago(500)], 60, now), 'online');
  assert.equal(locationStatus(base, [ago(61)], 60, now), 'offline');
  assert.equal(locationStatus(base, [null], 60, now), 'unavailable');
  assert.equal(locationStatus({ ...base, clock_in_type: 'phone', latitude: 1, longitude: 2 }, [], 60, now), 'ready');
  assert.equal(locationStatus({ ...base, clock_in_type: null }, [], 60, now), 'unavailable');
});

test('distance is in metres and changes are recorded old to new', () => {
  assert.equal(Math.round(metresBetween(11.5564, 104.9282, 11.5574, 104.9282)), 111);
  assert.deepEqual(siteChanges({ name: 'A', status: 'active' }, { name: 'A', status: 'disabled' }), [{ field: 'status', from: 'active', to: 'disabled' }]);
});
