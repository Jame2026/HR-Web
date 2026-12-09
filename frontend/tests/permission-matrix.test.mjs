import assert from "node:assert/strict";
import test from "node:test";
import {
  actionGrantKey,
  buildCheckedGrants,
  buildStoredGrants,
  countPermissionDiff,
} from "../src/features/system-admin-audit/admin/components/matrix/permissionGrants.ts";

/** Mirrors MODULE_PERMISSION_ACTIONS for the two modules named in the bug report. */
const CATALOG = [
  { key: "payroll", actions: ["View Payroll", "Manage Payroll", "Export Payroll"] },
  { key: "payroll-approval", actions: ["View Runs", "Approve Runs"] },
  { key: "leave", actions: ["View Leave", "Approve Leave"] },
  { key: "employees", actions: ["View Employees", "Manage Employees"] },
];

const checked = (entries) => buildCheckedGrants(entries, CATALOG);

/** Toggle one (module, action) pair the way handleTogglePermission does. */
function toggle(set, moduleKey, action) {
  const next = new Set(set);
  const key = actionGrantKey(moduleKey, action);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}

const VIEW = actionGrantKey("payroll", "View Payroll");
const MANAGE = actionGrantKey("payroll", "Manage Payroll");
const EXPORT = actionGrantKey("payroll", "Export Payroll");
const RUNS_VIEW = actionGrantKey("payroll-approval", "View Runs");
const RUNS_APPROVE = actionGrantKey("payroll-approval", "Approve Runs");

test("BUG 1: toggling one permission leaves sibling columns untouched (Payroll)", () => {
  const employee = checked([]);

  const afterGrant = toggle(employee, "payroll", "View Payroll");
  assert.equal(afterGrant.has(VIEW), true, "the clicked cell must turn on");
  assert.equal(afterGrant.has(MANAGE), false, "Manage must stay off");
  assert.equal(afterGrant.has(EXPORT), false, "Export must stay off");

  const afterRevert = toggle(afterGrant, "payroll", "View Payroll");
  assert.equal(afterRevert.has(VIEW), false);
  assert.equal(afterRevert.has(MANAGE), false);
  assert.equal(afterRevert.has(EXPORT), false);
});

test("BUG 1: same isolation in Payroll Approval", () => {
  const afterGrant = toggle(checked([]), "payroll-approval", "View Runs");
  assert.equal(afterGrant.has(RUNS_VIEW), true);
  assert.equal(afterGrant.has(RUNS_APPROVE), false, "Approve Runs must stay off");
});

test("BUG 1: a stored module key still lights every column of that module", () => {
  const full = checked(["payroll"]);
  assert.equal(full.has(VIEW), true);
  assert.equal(full.has(MANAGE), true);
  assert.equal(full.has(EXPORT), true);
});

test("BUG 1: revoking one column from full access keeps the other columns", () => {
  const afterRevoke = toggle(checked(["payroll"]), "payroll", "Manage Payroll");
  assert.equal(afterRevoke.has(VIEW), true, "View survives");
  assert.equal(afterRevoke.has(MANAGE), false, "Manage revoked");
  assert.equal(afterRevoke.has(EXPORT), true, "Export survives");
  // A partially ticked module must never be stored as the bare module key.
  const stored = buildStoredGrants(afterRevoke, CATALOG);
  assert.equal(stored.includes("payroll"), false);
  assert.equal(stored.includes(VIEW), true);
});

test("BUG 1: one click on a wildcard role does not revoke every other module", () => {
  const afterRevoke = toggle(checked(["*"]), "payroll", "Export Payroll");
  const stored = buildStoredGrants(afterRevoke, CATALOG);
  assert.notDeepEqual(stored, ["*"]);
  assert.equal(stored.includes("leave"), true, "unrelated modules stay granted");
  assert.equal(stored.includes("employees"), true);
});

test("BUG 2: the counter counts (role, permission) pairs and returns to 0", () => {
  const original = new Map([[1, checked([])]]);

  const one = new Map([[1, toggle(original.get(1), "payroll", "View Payroll")]]);
  assert.equal(countPermissionDiff(original, one), 1, "one cell -> 1");

  let three = toggle(original.get(1), "payroll", "View Payroll");
  three = toggle(three, "payroll", "Manage Payroll");
  three = toggle(three, "payroll", "Export Payroll");
  assert.equal(countPermissionDiff(original, new Map([[1, three]])), 3, "three cells -> 3");

  const reverted = new Map([[1, checked([])]]);
  assert.equal(countPermissionDiff(original, reverted), 0, "reverting -> 0");
});

test("BUG 2: discard drops the draft and the count returns to 0", () => {
  const original = new Map([[1, checked(["payroll"])]]);
  const draft = new Map([[1, checked([])]]);
  assert.equal(countPermissionDiff(original, draft), 3);
  const discarded = new Map(original);
  assert.equal(countPermissionDiff(original, discarded), 0);
});

test("BUG 2: counts across several roles add up", () => {
  const original = new Map([
    [1, checked([])],
    [2, checked(["payroll"])],
  ]);
  const draft = new Map([
    [1, toggle(checked([]), "leave", "View Leave")],
    [2, toggle(checked(["payroll"]), "payroll", "Export Payroll")],
  ]);
  assert.equal(countPermissionDiff(original, draft), 2);
});

test("a narrow grant is saved narrow, never widened to the whole module", () => {
  // Only "View Payroll" was granted; saving must not imply Manage or Export.
  const stored = buildStoredGrants(toggle(checked([]), "payroll", "View Payroll"), CATALOG);
  assert.deepEqual(stored, [VIEW]);
  assert.equal(stored.includes("payroll"), false, "must not become module-wide");
});

test("a fully ticked catalog collapses back to the wildcard", () => {
  const all = checked(["*"]);
  assert.deepEqual(buildStoredGrants(all, CATALOG), ["*"]);
});
