import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const read = (path) => readFileSync(fileURLToPath(new URL(`../src/${path}`, import.meta.url)), "utf8");

// Employee search/select pickers must not show a biometric PIN or ID chip. The PIN is an
// operations detail for devices, not something HR needs while choosing a person.
const pickers = {
  "Leave picker": "features/leave-holidays/leave/components/form/LeaveEmployeeAutocomplete.tsx",
  "Exit picker": "features/recruitment-onboarding/offboarding/exits/components/modal/ExitEmployeeSection.tsx",
  "Change Status picker": "features/employees-hr/employees/components/change-status/ChangeStatusEmployeeSection.tsx",
  "Attendance overtime picker": "features/attendance-scheduling/attendance-logs/components/overtime/OvertimeEmployeeSection.tsx",
  "Attendance time log picker": "features/attendance-scheduling/attendance-logs/components/time-log/TimeLogEmployeeSection.tsx",
};

test("employee pickers show no PIN or ID chip", () => {
  for (const [name, path] of Object.entries(pickers)) {
    const source = read(path);
    assert.doesNotMatch(source, /\$ui\("PIN:"\)/, `${name} must not render a PIN label`);
    assert.doesNotMatch(source, /\$ui\("ID:"\)/, `${name} must not render an ID chip`);
    assert.doesNotMatch(source, /formatPaddedPin/, `${name} must not format a padded PIN`);
    assert.doesNotMatch(source, /formatBiometricId/, `${name} must not format a biometric ID`);
    assert.doesNotMatch(source, /ri-fingerprint-line/, `${name} must not render the fingerprint PIN badge`);
    assert.doesNotMatch(source, /BU Biometric ID/, `${name} must not label a biometric ID`);
  }
});

test("employee pickers keep their selection affordances after the PIN removal", () => {
  // The selected row still needs a check mark, and the list still needs its count header.
  assert.match(read(pickers["Leave picker"]), /ri-check-line/);
  assert.match(read(pickers["Exit picker"]), /ri-check-line/);
  assert.match(read(pickers["Change Status picker"]), /ri-check-line/);
  assert.match(read(pickers["Attendance overtime picker"]), /ri-check-line/);
  assert.match(read(pickers["Attendance time log picker"]), /ri-check-line/);
});
