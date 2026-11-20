import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const read = (path) => readFileSync(fileURLToPath(new URL(`../src/features/leave-holidays/leave/components/settings/${path}`, import.meta.url)), "utf8");

const tab = read("approval-flow/LeaveApprovalFlowTabContent.tsx");
const view = read("LeaveSettingsView.tsx");
const entitlement = read("LeaveEntitlementRulesTabContent.tsx");

test("Approval Flow tab uses the same controls bar as its sibling settings tabs", () => {
  // Search moved into the shared inline-leading-icon pattern with a clear button.
  assert.match(entitlement, /ri-search-line absolute left-3 top-1\/2/);
  assert.match(tab, /ri-search-line absolute left-3 top-1\/2/);
  assert.match(tab, /placeholder=\{\$ui\("Search BUs, sites, designations\.\.\."\)\}/);
  assert.match(tab, /aria-label=\{\$ui\("Clear search"\)\}/);
  assert.match(tab, /rounded-xl text-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary\/10/);
  // The dead blue magnifying-glass button and the detached heading row are gone.
  assert.doesNotMatch(tab, /bg-\[#0088cc\] text-white rounded-r/);
  assert.doesNotMatch(tab, /\$ui\("APPROVAL FLOW INFO"\)/);
});

test("Approval Flow tab uses the shared Button for its primary actions", () => {
  assert.match(tab, /import \{ Button \} from "@\/shared\/components\/ui\/button"/);
  assert.match(tab, /import \{ AppIcon \} from "@\/shared\/components\/ui\/app-icon"/);
  assert.match(entitlement, /import \{ Button \} from "@\/shared\/components\/ui\/button"/);
  // Both the toolbar Add and the empty-state Create use the shared Button.
  assert.equal((tab.match(/<Button\b/g) || []).length, 2);
  assert.match(tab, /\$ui\("Add Leave Approval Flow"\)/);
  assert.match(tab, /\$ui\("Create Approval Flow"\)/);
});

test("Approval Flow cards and tables follow the sibling tab chrome", () => {
  assert.match(entitlement, /bg-white rounded-xl border border-border shadow-xs/);
  assert.match(tab, /bg-white rounded-xl border border-border shadow-xs overflow-hidden/);
  assert.match(entitlement, /<thead className="bg-muted border-b border-border text-foreground font-bold">/);
  assert.match(tab, /<thead className="bg-muted text-foreground font-bold border-b border-border">/);
  assert.match(entitlement, /className="py-3 px-4/);
  // 10 header cells (9 columns + the add-step action) and 10 body cells (9 + actions).
  assert.equal((tab.match(/py-3 px-4/g) || []).length, 20, "every step cell shares the sibling padding");
  // Header labels never wrap; the table already scrolls horizontally.
  assert.equal((tab.match(/<th className="whitespace-nowrap py-3 px-4/g) || []).length, 10);
  assert.doesNotMatch(tab, /py-2\.5 px-3/);
});

test("Approval Flow no longer hardcodes the legacy accent colour", () => {
  assert.doesNotMatch(tab, /#0088cc/);
  assert.doesNotMatch(tab, /#0077b3/);
  assert.match(tab, /hover:text-primary/);
});

test("settings tabs no longer show the browser focus rectangle", () => {
  assert.match(view, /focus:outline-none focus-visible:ring-2 focus-visible:ring-primary\/30/);
});

test("Approval Flow cards label the scope Position instead of Designation", () => {
  assert.match(tab, /<span className="text-foreground font-bold">\{\$ui\("Position"\)\}<\/span>/);
  assert.doesNotMatch(tab, /<span className="text-foreground font-bold">\{\$ui\("Designation"\)\}<\/span>/);
});

