import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const read = (path) => readFileSync(fileURLToPath(new URL(`../src/features/leave-holidays/leave/components/settings/${path}`, import.meta.url)), "utf8");
const modal = read("LeaveEntitlementRuleModal.tsx");

test("entitlement rule form uses the Change Status full-page shell", () => {
  // Same portal shell as Create Change Status / Create Leave / Exit.
  assert.match(modal, /createPortal\(modalContent, document\.body\)/);
  assert.match(modal, /useSidebar/);
  assert.match(modal, /ScrollToTopButton/);
  assert.match(modal, /change-status-form fixed top-\[calc\(5rem\+env\(safe-area-inset-top,0px\)\)\] bottom-0 right-0 z-30/);
  assert.match(modal, /role="dialog"[\s\S]*aria-modal="true"/);
  assert.match(modal, /style=\{\{ left: leftOffset \}\}/);
  // The little centered dialog is gone.
  assert.doesNotMatch(modal, /fixed inset-0 z-50 bg-black\/50/);
  assert.doesNotMatch(modal, /max-w-lg/);
});

test("entitlement rule form uses Change Status section cards and field rows", () => {
  assert.match(modal, /import \{ FieldRow \} from "@\/features\/employees-hr\/employees\/components\/change-status\/FieldRow"/);
  assert.equal((modal.match(/<FieldRow\b/g) || []).length, 4, "Rule Code, Status, Assigned Employees (view), Remark");
  for (const title of ["ENTITLEMENT RULE INFO", "APPLICABLE LEAVE TYPES", "REMARK"]) {
    assert.ok(modal.includes(`uppercase tracking-wider mb-5">{$ui("${title}")}`), `missing section card ${title}`);
  }
  assert.match(modal, /rounded-2xl border border-slate-200\/80 dark:border-border p-6 shadow-xs/);
});

test("entitlement rule controls follow the 36px / 6px Change Status baseline", () => {
  assert.match(modal, /const CONTROL =/);
  assert.match(modal, /h-\[36px\] border border-slate-200 dark:border-border rounded-\[6px\]/);
  assert.match(modal, /focus:border-\[#0284c7\] focus:ring-1 focus:ring-\[#0284c7\]/);
  // Rule code input, status select and the remark textarea all use it.
  assert.equal((modal.match(/\{CONTROL\}/g) || []).length, 3);
});

test("entitlement rule footer mirrors the Change Status Save / Discard pair", () => {
  assert.match(modal, /min-w-\[12\.5rem\] px-6 text-sm font-semibold shadow-sm/);
  assert.match(modal, /\$ui\("Save"\)/);
  assert.match(modal, /\$ui\("Discard"\)/);
  assert.match(modal, /disabled=\{saving \|\| !code\.trim\(\) \|\| selectedCodes\.length === 0\}/);
  // View mode collapses to a single Close action instead of Save/Discard.
  assert.match(modal, /\$ui\("Close"\)/);
});

test("entitlement rule keeps its existing view / edit / create behaviour", () => {
  assert.match(modal, /mode === "create"/);
  assert.match(modal, /leave_type_codes: selectedCodes/);
  assert.match(modal, /setSelectedCodes\(\(prev\) => \(prev\.includes\(c\) \? prev\.filter\(\(x\) => x !== c\) : \[\.\.\.prev, c\]\)\)/);
  assert.match(modal, /if \(event\.key === "Escape" && !saving\) onClose\(\)/);
});
