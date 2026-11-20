import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const read = (path) => readFileSync(fileURLToPath(new URL(`../src/features/leave-holidays/leave/components/settings/approval-flow/${path}`, import.meta.url)), "utf8");
const editor = read("LeaveApprovalFlowGroupEditor.tsx");
const dropdown = read("OrgMultiSelectDropdown.tsx");

test("flow group editor uses the shared Change Status full-page shell", () => {
  assert.match(editor, /import \{ LeaveFormShell \} from "\.\.\/\.\.\/form\/LeaveFormShell"/);
  assert.match(editor, /import \{ LeaveFormSection \} from "\.\.\/\.\.\/form\/LeaveFormSection"/);
  assert.match(editor, /<LeaveFormShell[\s\S]*title=\{initialGroup \? "Edit Leave Approval Flow Group" : "Create Leave Approval Flow Group"\}/);
  assert.match(editor, /onSubmit=\{handleSubmit\}/);
  // The hand-rolled page header and card wrapper are gone.
  assert.doesNotMatch(editor, /<form onSubmit=\{handleSubmit\}/);
  assert.doesNotMatch(editor, /text-xl sm:text-2xl font-normal/);
  assert.doesNotMatch(editor, /bg-\[#e2e8f0\]/);
});

test("flow group editor sections are Change Status style cards", () => {
  const sections = [...editor.matchAll(/<LeaveFormSection title="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(sections, [
    "LEAVE APPROVAL FLOW GROUP INFO",
    "APPROVAL FLOW INFO",
    "APPROVAL STEPS",
  ]);
});

test("flow group editor fields follow the 36px / 6px Change Status baseline", () => {
  assert.match(editor, /import \{ FieldRow \} from "@\/features\/employees-hr\/employees\/components\/change-status\/FieldRow"/);
  assert.equal((editor.match(/<FieldRow\b/g) || []).length, 7, "Flow Name, Sort Order, BU, Site, Department, Position, Employee Type");
  assert.match(editor, /px-3\.5 h-\[36px\] border border-slate-200 dark:border-border rounded-\[6px\]/);
  // The multi-select trigger shares the same height and radius.
  assert.match(dropdown, /min-h-\[36px\] px-3\.5 py-1 border rounded-\[6px\]/);
  assert.match(dropdown, /border-\[#0284c7\] ring-1 ring-\[#0284c7\]/);
});

test("flow group editor keeps the steps table, Apply To bar and step dialog", () => {
  assert.match(editor, /<thead className="bg-muted text-foreground font-bold border-b border-border">/);
  assert.match(editor, /\$ui\("Apply To:"\)/);
  assert.match(editor, /title=\{\$ui\("Add flow step"\)\}/);
  // The step dialog has its own <form> and portal, so it must render outside the shell's form.
  const shellClose = editor.indexOf("</LeaveFormShell>");
  const modalOpen = editor.indexOf("<LeaveApprovalFlowStepModal");
  assert.ok(shellClose > -1 && modalOpen > shellClose, "step dialog must live outside LeaveFormShell");
});

test("flow group editor footer matches the Change Status Save / Discard pair", () => {
  assert.match(editor, /<Button type="submit" size="lg" className="min-w-\[12\.5rem\] px-6 text-sm font-semibold shadow-sm">/);
  assert.match(editor, /\$ui\("Discard"\)/);
});
