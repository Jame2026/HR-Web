import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

test("tab slide animations clear transform and will-change after finishing", () => {
  const animationsCss = readFrontend("src/styles/animations.css");
  assert.doesNotMatch(
    animationsCss,
    /\.animate-cover-slide-(?:right|left)\s*\{[^}]*forwards/s,
    "Slide animation should not keep transform forwards after completion"
  );
  assert.doesNotMatch(
    animationsCss,
    /\.animate-cover-slide-(?:right|left)\s*\{[^}]*will-change:\s*transform/s,
    "Slide animation should not retain will-change: transform as a fixed containing block"
  );
  assert.match(animationsCss, /100%\s*\{\s*transform:\s*none;/);
});

test("schedule matrix tooltip and context menu portal to document.body and use top-layer popovers", () => {
  const tooltipSrc = readFrontend(
    "src/features/attendance-scheduling/monthly-schedule/ScheduleMatrixHoverTooltip.tsx"
  );
  const menuSrc = readFrontend(
    "src/features/attendance-scheduling/monthly-schedule/ScheduleMatrixContextMenu.tsx"
  );

  assert.match(tooltipSrc, /createPortal\([\s\S]*document\.body\s*\)/);
  assert.match(tooltipSrc, /popover:\s*"hint"/);
  assert.match(tooltipSrc, /inset-auto m-0/);
  assert.match(tooltipSrc, /flipBelow/);

  assert.match(menuSrc, /createPortal\([\s\S]*document\.body\s*\)/);
  assert.match(menuSrc, /popover:\s*"manual"/);
  assert.match(menuSrc, /data-motion="none"/);
  assert.match(menuSrc, /inset-auto m-0/);
  assert.match(menuSrc, /Escape/);
});

test("schedule matrix cells handle keyboard click fallback and hover bottom coordinate", () => {
  for (const rel of [
    "src/features/attendance-scheduling/monthly-schedule/ScheduleMatrixTimeSheetCell.tsx",
    "src/features/attendance-scheduling/monthly-schedule/ScheduleMatrixCell.tsx",
  ]) {
    const src = readFrontend(rel);
    assert.match(src, /x === 0 && y === 0 && cellEl/);
    assert.match(src, /bottom:\s*rect\.bottom/);
  }
});

test("schedule matrix modals portal out to document.body", () => {
  for (const rel of [
    "src/features/attendance-scheduling/monthly-schedule/AttendanceLogModal.tsx",
    "src/features/attendance-scheduling/monthly-schedule/CreateCellLeaveModal.tsx",
    "src/features/attendance-scheduling/monthly-schedule/ScheduleMatrixEditModal.tsx",
    "src/features/missions/components/modals/CreateMissionModal.tsx",
  ]) {
    const src = readFrontend(rel);
    assert.match(src, /createPortal\(/, `${rel} should use createPortal`);
    assert.match(src, /document\.body/, `${rel} should portal to document.body`);
  }
});
