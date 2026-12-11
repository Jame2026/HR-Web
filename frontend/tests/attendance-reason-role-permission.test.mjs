
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(frontendRoot, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

function readCatalog(language) {
  const raw = readFrontend(`src/i18n/local/${language}/ui.ts`);
  const body = raw
    .replace(/^export default /, "")
    .trim()
    .replace(/;$/, "")
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");
  return JSON.parse(body);
}

test("both reason flags are offered in the role scope form, in their own group", () => {
  const overrides = readFrontend("src/features/system-admin-audit/admin/constants/scopeOverrides.ts");

  assert.match(overrides, /key:\s*"attendance_late_reason"/);
  assert.match(overrides, /key:\s*"attendance_early_reason"/);
  assert.match(overrides, /label:\s*"Late check-in requires a reason"/);
  assert.match(overrides, /label:\s*"Early check-out requires a reason"/);
  assert.match(overrides, /export const SCOPE_OVERRIDES = \[\.\.\.ACTION_OVERRIDES, \.\.\.VISIBILITY_OVERRIDES\]/);
});

test("the two flags are grouped as Attendance Reason Rules and excluded from the general group", () => {
  const section = readFrontend("src/features/system-admin-audit/admin/components/RoleScopeSection.tsx");

  assert.match(section, /title:\s*"Attendance Reason Rules"/);
  assert.match(section, /i\.key === "attendance_late_reason"\s*\|\|\s*i\.key === "attendance_early_reason"/);
  assert.match(section, /i\.key !== "attendance_late_reason"/);
  assert.match(section, /i\.key !== "attendance_early_reason"/);
});

test("the flags are typed on both the role record and the form state", () => {
  const adminTypes = readFrontend("src/features/system-admin-audit/admin/types.ts");

  const occurrences = adminTypes.match(/attendance_late_reason:\s*boolean;/g) ?? [];
  assert.equal(occurrences.length, 2);
  const early = adminTypes.match(/attendance_early_reason:\s*boolean;/g) ?? [];
  assert.equal(early.length, 2);
});

test("a newly created role keeps both demands on, matching the server default", () => {
  const presets = readFrontend("src/features/system-admin-audit/admin/constants/categoryPresets.ts");

  const presetCount = (presets.match(/^\s{2}\w+:\s*\{$/gm) ?? []).length;
  const lateOn = (presets.match(/attendance_late_reason:\s*true/g) ?? []).length;
  const earlyOn = (presets.match(/attendance_early_reason:\s*true/g) ?? []).length;
  assert.ok(presetCount >= 5, `expected at least 5 category presets, found ${presetCount}`);
  assert.equal(lateOn, presetCount);
  assert.equal(earlyOn, presetCount);
});

test("an older role payload without the flags still asks for reasons", () => {
  const roleUtils = readFrontend("src/features/auth/hooks/permissions/roleUtils.ts");

  assert.match(roleUtils, /attendance_late_reason:\s*!!\(r\.attendance_late_reason \?\? true\)/);
  assert.match(roleUtils, /attendance_early_reason:\s*!!\(r\.attendance_early_reason \?\? true\)/);
  assert.doesNotMatch(roleUtils, /attendance_late_reason:\s*!!r\.attendance_late_reason\b/);
});

test("both catalogue entries exist for every new string", () => {
  const english = readCatalog("en");
  const khmer = readCatalog("km");

  for (const key of [
    "ui.Late check-in requires a reason",
    "ui.Early check-out requires a reason",
    "ui.Attendance Reason Rules",
    "ui.On by default. When off, this role may check in late without typing a reason; lateness is still recorded.",
    "ui.On by default. When off, this role may check out early without typing a reason; early minutes are still recorded.",
    "ui.Late check-in reason",
    "ui.Early check-out reason",
  ]) {
    assert.ok(english[key]?.trim(), `missing English entry: ${key}`);
    assert.ok(khmer[key]?.trim(), `missing Khmer entry: ${key}`);
  }
});

test("the Role & Permission matrix edits both flags per role, not only the role modal", () => {
  const card = readFrontend("src/features/system-admin-audit/admin/components/matrix/ReasonPolicyCard.tsx");
  const cards = readFrontend("src/features/system-admin-audit/admin/components/matrix/ModulePermissionCards.tsx");
  const matrix = readFrontend("src/features/system-admin-audit/admin/components/RolePermissionMatrix.tsx");

  // The card is rendered inside the matrix itself, so the page and the modal agree.
  assert.match(card, /export const ReasonPolicyCard = memo\(function ReasonPolicyCard/);
  assert.match(card, /key: "late", label: "Late check-in reason"/);
  assert.match(card, /key: "early", label: "Early check-out reason"/);
  assert.match(card, /onClick=\{\(\) => onToggleReason\(role, column\.key\)\}/);
  assert.match(cards, /<ReasonPolicyCard\s/);
  assert.match(matrix, /getReasonPolicy=\{reasonPolicyFor\}/);
  assert.match(matrix, /onToggleReason=\{handleToggleReason\}/);
});

test("the matrix saves each role once and reloads the roles afterwards", () => {
  const hook = readFrontend("src/features/system-admin-audit/admin/components/matrix/useRolePermissionMatrix.ts");
  const save = readFrontend("src/features/system-admin-audit/admin/components/matrix/matrixSave.ts");
  const draft = readFrontend("src/features/system-admin-audit/admin/components/matrix/useReasonPolicyDraft.ts");

  // Both edits merge into a single PUT per role.
  assert.match(save, /const targets = new Map<number, \{ role: AppRole; grants: boolean; reasons: boolean \}>\(\)/);
  assert.match(save, /body\.attendance_late_reason = policy\.late;/);
  assert.match(save, /body\.attendance_early_reason = policy\.early;/);
  // A saved flag change must not be re-read from the stale role row.
  assert.match(hook, /await onRefresh\?\.\(\);/);
  // The flags are drafted apart from the module grants.
  assert.match(draft, /const \[draftReasons, setDraftReasons\] = useState<ReasonMap>/);
  assert.match(draft, /draft\.late !== saved\.late \|\| draft\.early !== saved\.early/);
});

test("the backend rule stays per-role and defaults to demanding a reason", () => {
  const policy = fs.readFileSync(
    path.join(repoRoot, "backend/modules/attendance/services/attendance-reason-policy.ts"),
    "utf8",
  );

  assert.match(policy, /attendance_late_reason \?\? true/);
  assert.match(policy, /attendance_early_reason \?\? true/);
  assert.match(policy, /return lateness\.required && policy\.lateReason/);
  assert.match(policy, /return early\.required && policy\.earlyReason/);
});
