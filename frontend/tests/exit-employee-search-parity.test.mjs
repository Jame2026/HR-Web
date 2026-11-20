import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const src = fileURLToPath(new URL("../src/", import.meta.url));

function load(path) {
  const file = resolve(src, path);
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function("exports", "require", compiled)(exports, (name) => {
    if (name.startsWith("@/")) return load(`${name.slice(2)}.ts`);
    if (name.startsWith(".")) return load(`${resolve(dirname(file), name).replace(src, "").replace(/\\/g, "/").replace(/^\//, "")}.ts`);
    throw new Error(`Unexpected dependency ${name}`);
  });
  return exports;
}

const leave = load("features/leave-holidays/leave/components/form/leaveEmployeeMatch.ts");
const exit = load("features/recruitment-onboarding/offboarding/exits/hooks/exitEmployeeMatch.ts");

// Mirrors the directory rows shown in the Exit screenshot.
const employees = [
  { id: "1", first_name: "Dararithy", last_name: "Thong", biometric_user_id: "001", employee_code: "001", role: "Senior HR & Admin Officer", department: "HR", branches: { name: "UNI Holding" } },
  { id: "2", first_name: "Mab", last_name: "Kan", biometric_user_id: "2", employee_code: "2", role: "Sale Manager", department: "Sales", branches: { name: "PINEX AGRO CO., LTD" } },
  { id: "3", first_name: "Kimsel", last_name: "Ngim", biometric_user_id: "3", employee_code: "3", role: "Property Management", department: "Property", branches: { name: "PINEX AGRO CO., LTD" } },
];

test("Exit employee search returns exactly the same employees as the Leave picker", () => {
  for (const query of ["", "kan", "KAN", "Kan Mab", "2", "002", "id:001", "#1", "sale", "property", "pinex", "hr", "admin", "001", "02", "nomatch"]) {
    const exitIds = employees.filter((e) => exit.matchExitEmployee(e, query)).map((e) => e.id);
    const leaveIds = employees.filter((e) => leave.matchLeaveEmployee(e, query)).map((e) => e.id);
    assert.deepEqual(exitIds, leaveIds, `Query "${query}" must match the same employees on both pickers`);
  }
});

test("Exit search honours the Leave numeric rules (exact PIN, then padded prefix while typing)", () => {
  assert.deepEqual(employees.filter((e) => exit.matchExitEmployee(e, "1")).map((e) => e.id), ["1"]);
  assert.deepEqual(employees.filter((e) => exit.matchExitEmployee(e, "001")).map((e) => e.id), ["1"]);
  assert.deepEqual(
    employees.filter((e) => exit.matchExitEmployee(e, "0")).map((e) => e.id),
    ["1", "2", "3"],
    "a partial digit prefix keeps listing padded PINs, exactly like Leave",
  );
});

test("Exit keeps the Leave listing order: BU PIN, then employee name", () => {
  const shuffled = [employees[2], employees[0], employees[1]];
  assert.deepEqual([...shuffled].sort(exit.compareExitEmployees).map((e) => e.id), ["1", "2", "3"]);
});

test("Exit picker reuses the Leave presentation helpers and leaves no ad-hoc filter behind", () => {
  const section = readFileSync(new URL("../src/features/recruitment-onboarding/offboarding/exits/components/modal/ExitEmployeeSection.tsx", import.meta.url), "utf8");
  const search = readFileSync(new URL("../src/features/recruitment-onboarding/offboarding/exits/hooks/useExitEmployeeSearch.ts", import.meta.url), "utf8");
  assert.match(section, /import \{ getLeaveEmployeeInitials, getLeaveEmployeeName \} from "@\/features\/leave-holidays\/leave\/utils\/leaveDisplayUtils"/);
  assert.match(section, /getLeaveEmployeeName\(emp\)/);
  assert.match(section, /getLeaveEmployeeInitials\(emp\)/);
  assert.match(section, /\$ui\("employee"\)/);
  assert.match(section, /ri-check-line/);
  // PINs are not shown in employee pickers; the old Exit-only ID badge is gone too.
  assert.doesNotMatch(section, /\$ui\("PIN:"\)/);
  assert.doesNotMatch(section, /formatPaddedPin/);
  assert.doesNotMatch(section, /\$ui\("ID:"\)/);
  assert.doesNotMatch(section, /emp\.branches\?\.name \? \$ui\("{{value0}} ·"/);
  // Searching is delegated to the shared matcher instead of the old inline filter.
  assert.match(search, /matchExitEmployee/);
  assert.match(search, /compareExitEmployees/);
  assert.doesNotMatch(search, /rawBio\.includes\(cleanDigits\)/);
});
