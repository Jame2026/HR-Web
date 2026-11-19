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

test("Create Change Status uses the Add Employee full-page layout with internal scrolling", () => {
  assert.match(modalSource, /body\.style\.overflow = "hidden"/);
  assert.match(modalSource, /role="dialog"/);
  assert.match(modalSource, /aria-modal="true"/);
  assert.match(modalSource, /<h1 id=\{titleId\} className="text-base sm:text-lg font-bold/);
  assert.match(modalSource, /fixed top-\[calc\(5rem\+env\(safe-area-inset-top,0px\)\)\] bottom-0 right-0 z-30/);
  assert.match(modalSource, /style=\{\{ left: leftOffset \}\}/);
  assert.match(modalSource, /className="w-full space-y-4"/);
  assert.match(modalSource, /left-0 right-0 bottom-0 z-20 bg-white/);
  assert.match(modalSource, /min-h-0 flex-1 overflow-y-auto overscroll-contain/);
  assert.match(modalSource, /<ScrollToTopButton scrollContainerRef=\{formScrollRef\}/);
  assert.doesNotMatch(modalSource, /max-w-4xl|bg-black\/50/);
});

test("Change Status uses direct create and a separate accessible settings menu", () => {
  assert.match(headerSource, /onClick=\{onOpenRecordModal\}/);
  assert.match(headerSource, /aria-label=\{\$ui\("More Change Status actions"\)\}/);
  assert.match(headerSource, /<DropdownMenuTrigger asChild>/);
  assert.doesNotMatch(headerSource, /showDropdown/);
});
