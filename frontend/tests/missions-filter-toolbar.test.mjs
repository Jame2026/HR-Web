import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const read = (path) => readFileSync(fileURLToPath(new URL(`../src/features/missions/components/${path}`, import.meta.url)), "utf8");
const bar = read("MissionsFilterBar.tsx");
const trigger = read("filters/FilterDropdownTrigger.tsx");
const typeDropdown = read("filters/MissionTypeDropdown.tsx");
const scopeDropdown = read("filters/MissionScopeDropdown.tsx");
const statusDropdown = read("filters/MissionStatusDropdown.tsx");
const dateDropdown = read("filters/MissionDateRangeDropdown.tsx");
const employeesBar = readFileSync(fileURLToPath(new URL("../src/features/employees-hr/employees/components/EmployeesFilterBar.tsx", import.meta.url)), "utf8");

test("missions filter bar uses the same FilterToolbar as the Employees page", () => {
  assert.match(bar, /import \{ FilterToolbar \} from "@\/shared\/components\/ui\/filter-toolbar"/);
  // Both pages resolve the same shared toolbar module.
  assert.match(employeesBar, /from ['"]@\/shared\/components\/ui\/filter-toolbar['"]/);
  // Same prop contract: search + actions + quick filters.
  for (const prop of ["searchValue={search}", "onSearchChange={onSearchChange}", "actions={", "quickFilters={"]) {
    assert.ok(bar.includes(prop), `missing FilterToolbar prop ${prop}`);
  }
  // The bespoke bar and its dead blue search button are gone.
  assert.doesNotMatch(bar, /bg-\[#1e3a8a\]/);
  assert.doesNotMatch(bar, /rounded-l-md/);
  assert.doesNotMatch(bar, />\s*Search\s*</);
});

test("missions toolbar actions are shared outline Buttons", () => {
  assert.match(bar, /import \{ Button \} from "@\/shared\/components\/ui\/button"/);
  assert.match(bar, /import \{ AppIcon \} from "@\/shared\/components\/ui\/app-icon"/);
  assert.match(bar, /<Button type="button" variant="outline" size="sm" onClick=\{onExportExcel\}/);
  assert.match(bar, /<Button type="button" variant="outline" size="sm" onClick=\{onRefresh\}/);
});

test("every mission dropdown trigger shares one 36px / rounded-md component", () => {
  assert.match(trigger, /inline-flex h-9 cursor-pointer items-center gap-1\.5 rounded-md border px-3 text-xs font-medium/);
  assert.match(trigger, /focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/);
  assert.match(trigger, /aria-expanded=\{isOpen\}/);
  for (const [name, source] of Object.entries({ typeDropdown, scopeDropdown, statusDropdown, dateDropdown })) {
    assert.match(source, /FilterDropdownTrigger/, `${name} must use the shared trigger`);
    // The pill styling is gone everywhere.
    assert.doesNotMatch(source, /rounded-full border text-xs font-medium/, `${name} still has the old pill trigger`);
    assert.doesNotMatch(source, /border-sky-400 bg-white text-sky-600/, `${name} still has the old accent colors`);
    // The trigger itself carried shadow-2xs; the panel/other buttons may still use a shadow.
    assert.doesNotMatch(source, /transition-colors cursor-pointer shadow-2xs/, `${name} trigger still has the old shadow`);
  }
});

test("missions dropdown panels use the shared popover surface", () => {
  for (const [name, source] of Object.entries({ typeDropdown, scopeDropdown, statusDropdown, dateDropdown })) {
    assert.doesNotMatch(source, /rounded-xl shadow-(lg|xl) bg-white/, `${name} panel still uses the old chrome`);
  }
});

test("missions filter state semantics are unchanged", () => {
  assert.match(bar, /selectedFilter !== "all"/);
  assert.match(bar, /selectedStatus !== "all"/);
  assert.match(bar, /onDateRangeChange\("all", undefined, undefined, "All Time"\)/);
  // Every dropdown still closes after a pick (4) and the outside-click handler also clears it.
  assert.equal((bar.match(/setOpenDropdown\(null\)/g) || []).length, 5);
});
