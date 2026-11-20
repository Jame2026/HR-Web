import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const read = (path) =>
  readFileSync(fileURLToPath(new URL(`../src/${path}`, import.meta.url)), "utf8");

test("CreateMissionPage omits other employees section on working outside", () => {
  const page = read("features/missions/pages/CreateMissionPage.tsx");

  // CreateMissionOtherEmployeesSection must only render when NOT isWorkingOutside
  assert.match(
    page,
    /\{!isWorkingOutside && \(\s*<CreateMissionOtherEmployeesSection/s,
    "Other employees section must be omitted when isWorkingOutside is true",
  );

  // AddOtherEmployeesModal must only mount when NOT isWorkingOutside
  assert.match(
    page,
    /\{!isWorkingOutside && \(\s*<AddOtherEmployeesModal/s,
    "Add other employees modal must be omitted when isWorkingOutside is true",
  );
});

test("Missions and other employees components label Position instead of Designation", () => {
  const otherSection = read(
    "features/missions/components/create-mission/CreateMissionOtherEmployeesSection.tsx",
  );
  assert.match(otherSection, /\{\$ui\("Position"\)\}/);
  assert.doesNotMatch(otherSection, /\{\$ui\("Designation"\)\}/);

  const empInfo = read(
    "features/missions/components/view-detail/ViewMissionEmployeeInfo.tsx",
  );
  assert.match(empInfo, /\{\$ui\("Position"\)\}/);
  assert.doesNotMatch(empInfo, /\{\$ui\("Designation"\)\}/);

  const tabs = read(
    "features/missions/components/view-detail/ViewMissionTabs.tsx",
  );
  assert.match(tabs, /\{\$ui\("Position"\)\}/);
  assert.doesNotMatch(tabs, /\{\$ui\("Designation"\)\}/);
});
