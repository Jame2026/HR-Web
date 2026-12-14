import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function fixture(overrides = {}) {
  const calls = []; const notices = []; const busy = []; let succeeded = false;
  const sandbox = { exports: {}, console, require(name) {
    if (name.includes('ui-text')) return { uiText: (value) => value };
    if (name.includes('timeRequestService')) return { createTimeRequest: async (payload) => calls.push(payload) };
    if (name.includes('Toast')) return { toast: (...args) => notices.push(args) };
    if (name.includes('s3-storage')) return { uploadFileToS3: async () => ({ url: 'unused' }) };
    if (name.includes('timeRequestViewUtils')) return { getRequestedPunchRemarks: (row) => row.remark };
    throw Error(`Unexpected dependency: ${name}`);
  } };
  const source = fs.readFileSync(new URL('../src/features/attendance-scheduling/attendance-logs/components/time-requests/createTimeRequestSubmit.ts', import.meta.url), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, sandbox);
  const props = {
    canCreateTimeRequest: true, selectedEmployeeId: 'employee', selectedEmployee: { id: 'employee', branch_id: 'branch' },
    isSelfRequest: false, assignedApprover: null, selectedFile: null, generalRemark: '', actorName: 'Admin', actorRole: 'super_admin',
    rows: [{ date: '2026-12-11', newClockIn: '08:00', newClockOut: '', remark: 'Forgot clock-in', workLocationId: 'site' }],
    setSubmitting: (value) => busy.push(value), onSuccess: () => { succeeded = true; }, ...overrides,
  };
  return { calls, notices, busy, succeeded: () => succeeded,
    submit: () => sandbox.exports.createTimeRequestSubmit(props)({ preventDefault() {} }),
  };
}

test('direct creation submits auto-approval without requiring an approver', async () => {
  const f = fixture({ autoApprove: true }); await f.submit();
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].auto_approve, true);
  assert.equal(f.calls[0].approver_id, null);
  assert.equal(f.calls[0].requested_time_in, '08:00:00');
  assert.equal(f.calls[0].requested_time_out, null);
  assert.equal(f.calls[0].work_location_id, 'site');
  assert.deepEqual(f.busy, [true, false]);
  assert.equal(f.succeeded(), true);
  assert.match(f.notices.at(-1)[1], /record\(s\) and applied/);
});

test('ordinary creation lets the server resolve the supervisor when no approver is supplied', async () => {
  const f = fixture(); await f.submit();
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].auto_approve, false);
  assert.equal(f.calls[0].approver_id, null);
  assert.equal(f.succeeded(), true);
});

test('ordinary creation with an approver retains pending workflow payload', async () => {
  const f = fixture({ assignedApprover: { id: 'supervisor' } }); await f.submit();
  assert.equal(f.calls[0].auto_approve, false);
  assert.equal(f.calls[0].approver_id, 'supervisor');
  assert.match(f.notices.at(-1)[1], /queued for confirmation/);
});

test('direct creation still validates permissions and a nonempty correction', async () => {
  for (const overrides of [{ canCreateTimeRequest: false }, { rows: [] }, { rows: [{ newClockIn: '', newClockOut: '' }] }]) {
    const f = fixture({ autoApprove: true, ...overrides }); await f.submit();
    assert.equal(f.calls.length, 0);
    assert.equal(f.succeeded(), false);
  }
});
