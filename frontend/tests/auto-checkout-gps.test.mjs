import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

function load(name, imports) {
  const source = readFileSync(new URL(`../src/components/geofence/${name}.ts`, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  new Function('require', 'exports', code)(name => {
    if (!(name in imports)) throw new Error(`Unexpected import ${name}`);
    return imports[name];
  }, exports);
  return exports;
}

const schedule = load('geofenceScheduleUtils', { '@/lib/date': {} });

test('cutoff respects branch, site, company defaults and midnight', () => {
  const rows = [
    { key: 'auto_checkout_time', value: '17:30' },
    { key: 'auto_checkout_enabled', value: 'false' },
    { key: 'site_auto_checkout_time_site', value: '18:30' },
    { key: 'site_auto_checkout_enabled_site', value: 'true' },
    { key: 'bu_auto_checkout_time_branch', value: '00:00' },
    { key: 'bu_auto_checkout_enabled_branch', value: 'false' },
  ];
  assert.deepEqual(schedule.resolveAutoCheckoutThreshold(null, 1020, rows), { thresholdMin: 1050, isAutoCheckoutEnabled: false });
  assert.deepEqual(schedule.resolveAutoCheckoutThreshold(null, 1020, rows, 'site'), { thresholdMin: 1110, isAutoCheckoutEnabled: true });
  assert.deepEqual(schedule.resolveAutoCheckoutThreshold('branch', 1020, rows, 'site'), { thresholdMin: 0, isAutoCheckoutEnabled: false });
});

test('unavailable GPS never submits checkout; fresh GPS sends no client-computed time', async () => {
  let missing = true;
  let result = { checkedOutCount: 0 };
  const posts = [];
  const position = { coords: { latitude: 11.58, longitude: 104.92, accuracy: 10 }, timestamp: 12345 };
  const { executeAutoCheckout } = load('geofenceAutoCheckout', {
    '@/lib/geo': { getCurrentPosition: async options => {
      assert.equal(options.maximumAge, 0);
      if (missing) throw new Error('Permission denied');
      return position;
    } },
    '@/shared/lib/apiClient': { api: { post: async (url, body) => { posts.push({ url, body }); return result; } } },
    './geofenceScheduleUtils': schedule,
  });
  assert.equal(await executeAutoCheckout('record'), null);
  assert.equal(posts.length, 0);
  missing = false;
  assert.equal(await executeAutoCheckout('record'), null, 'inside or skipped requests remain retryable');
  assert.deepEqual(posts[0], { url: '/attendance/records/record/auto-checkout', body: {
    latitude: 11.58, longitude: 104.92, accuracy: 10, timestamp: 12345,
  } });
  result = { checkedOutCount: 1, time: '19:00:00' };
  const alert = await executeAutoCheckout('record');
  assert.equal(alert.mode, 'auto_checkout');
  assert.match(alert.message, /7:00 PM/);
  assert.equal(posts.length, 2, 'a skipped location check must not prevent a later departure');
});
