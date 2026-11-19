import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const modalSource = fs.readFileSync(
  new URL("../src/features/employees-hr/employees/components/CreateChangeStatusModal.tsx", import.meta.url),
  "utf8",
);

const headerSource = fs.readFileSync(
  new URL("../src/features/employees-hr/status-changes/components/MovementsHeader.tsx", import.meta.url),
  "utf8",
);

test("Create Change Status locks background scrolling and keeps form scrolling inside the dialog", () => {
  assert.match(modalSource, /body\.style\.overflow = "hidden"/);
  assert.match(modalSource, /role="dialog"/);
  assert.match(modalSource, /aria-modal="true"/);
  assert.match(modalSource, /min-h-0 flex-1 overflow-y-auto overscroll-contain/);
});

test("Change Status trigger exposes stable menu accessibility state", () => {
  assert.match(headerSource, /aria-label=\{\$ui\("Change Status"\)\}/);
  assert.match(headerSource, /aria-expanded=\{showDropdown\}/);
  assert.match(headerSource, /role="menu"/);
});
