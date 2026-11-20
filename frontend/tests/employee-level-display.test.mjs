import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const src = fileURLToPath(new URL("../src/", import.meta.url));
const read = (path) => readFileSync(fileURLToPath(new URL(`../src/${path}`, import.meta.url)), "utf8");

function loadEmployeeName() {
  const file = fileURLToPath(new URL("../src/shared/lib/employeeName.ts", import.meta.url));
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function("exports", "require", compiled)(exports, () => ({}));
  return exports;
}

const { formatEmployeePosition } = loadEmployeeName();

test("formatEmployeePosition appends the level like the movement card", () => {
  assert.equal(formatEmployeePosition("Senior HR & Admin Officer", "Senior"), "Senior HR & Admin Officer (Senior)");
  assert.equal(formatEmployeePosition("Senior HR & Admin Officer", null), "Senior HR & Admin Officer");
  assert.equal(formatEmployeePosition("Senior HR & Admin Officer", ""), "Senior HR & Admin Officer");
  assert.equal(formatEmployeePosition("Senior HR & Admin Officer", "   "), "Senior HR & Admin Officer");
  // Already-labelled positions are not double-suffixed.
  assert.equal(formatEmployeePosition("Senior HR & Admin Officer (Senior)", "Senior"), "Senior HR & Admin Officer (Senior)");
  assert.equal(formatEmployeePosition("Senior HR & Admin Officer (senior)", "Senior"), "Senior HR & Admin Officer (senior)");
  // A missing position stays missing, even when a level exists.
  assert.equal(formatEmployeePosition(null, "Senior"), "");
  assert.equal(formatEmployeePosition(undefined, "Senior"), "");
  assert.equal(formatEmployeePosition("   ", "Senior"), "");
});

test("every employee picker and card renders position through the shared helper", () => {
  const sites = {
    "Leave autocomplete": "features/leave-holidays/leave/components/form/LeaveEmployeeAutocomplete.tsx",
    "Exit picker": "features/recruitment-onboarding/offboarding/exits/components/modal/ExitEmployeeSection.tsx",
    "Change Status picker": "features/employees-hr/employees/components/change-status/ChangeStatusEmployeeSection.tsx",
    "Change Status summary": "features/employees-hr/employees/components/change-status/ChangeStatusEmployeeSummary.tsx",
    "Movement employee snapshot": "features/employees-hr/status-changes/components/movement-forms/SelectedEmployeeSnapshot.tsx",
    "Attendance overtime picker": "features/attendance-scheduling/attendance-logs/components/overtime/OvertimeEmployeeSection.tsx",
    "Attendance time log picker": "features/attendance-scheduling/attendance-logs/components/time-log/TimeLogEmployeeSection.tsx",
    "Warnings picker": "features/employees-hr/warnings/components/WarningEmployeeField.tsx",
    "Warnings detail card": "features/employees-hr/warnings/components/WarningDetailEmployeeCard.tsx",
    "Exit table row": "features/recruitment-onboarding/offboarding/exits/components/ExitTableRow.tsx",
    "Mission detail": "features/missions/components/view-detail/ViewMissionEmployeeInfo.tsx",
    "Working outside card": "features/working-outside/components/OutsideWorkEmployeeCard.tsx",
    "Leave balances": "features/leave-holidays/leave/components/balances/LeaveBalancesTabContent.tsx",
    "Leave detail": "features/leave-holidays/leave/components/detail/LeaveDetailEmployeeInfo.tsx",
    "Leave approver search": "features/leave-holidays/leave/components/settings/LeaveApproverSearchSelect.tsx",
    "Leave flow step fields": "features/leave-holidays/leave/components/settings/approval-flow/LeaveApprovalFlowStepFormFields.tsx",
    "Schedule template picker": "features/attendance-scheduling/schedule-templates/TemplateAddEmployeeModal.tsx",
    "Shift assign card": "features/attendance-scheduling/shifts/components/modals/AssignStaffCard.tsx",
    "Benefits batch enroll": "features/payroll-finance/benefits/components/BatchEnrollModal.tsx",
  };
  for (const [name, path] of Object.entries(sites)) {
    const source = read(path);
    assert.match(source, /formatEmployeePosition/, `${name} must format position with the employee level`);
  }
});

test("employee types expose employee_level so the helper has data to read", () => {
  for (const path of [
    "features/leave-holidays/leave/types.ts",
    "features/attendance-scheduling/attendance-logs/types.ts",
    "features/employees-hr/warnings/types.ts",
    "features/recruitment-onboarding/offboarding/exits/types.ts",
  ]) {
    assert.match(read(path), /employee_level\??:/, `${path} must declare employee_level`);
  }
});

test("the movements table keeps its dedicated Employee Level column (no duplication)", () => {
  const row = read("features/employees-hr/status-changes/components/MovementsTableRow.tsx");
  const header = read("features/employees-hr/status-changes/components/MovementsTableView.tsx");
  assert.match(header, /\$ui\("Employee Level"\)/);
  assert.match(row, /const employeeLevel =/);
  // Its position cell stays plain so the separate level column isn't repeated.
  assert.doesNotMatch(row, /formatEmployeePosition/);
});
