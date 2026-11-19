import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const featurePath = new URL("../src/features/employees-hr/status-changes/", import.meta.url);

const readFeatureFile = (relativePath) =>
  readFile(new URL(relativePath, featurePath), "utf8");

test("change-status table does not render selection checkboxes", async () => {
  const [table, row] = await Promise.all([
    readFeatureFile("components/MovementsTableView.tsx"),
    readFeatureFile("components/MovementsTableRow.tsx"),
  ]);

  assert.doesNotMatch(table, /type=["']checkbox["']/);
  assert.doesNotMatch(row, /type=["']checkbox["']/);
  assert.doesNotMatch(table, /selectedIds|selectAll|onSelectAll|onSelectOne|isIndeterminate/);
  assert.doesNotMatch(row, /isSelected|onSelectOne/);
  assert.match(table, /onSelectMovement/);
  assert.match(row, /MovementsTableRowMenu/);
});

test("change-status page does not expose bulk selection actions", async () => {
  const [page, filterBar] = await Promise.all([
    readFeatureFile("page.tsx"),
    readFeatureFile("components/MovementsFilterBar.tsx"),
  ]);

  const removedSelectionTerms = /selectedIds|handleSelectAll|handleSelectOne|handleBulkDelete|selectedCount|onBulkDelete|deletingBulk/;
  assert.doesNotMatch(page, removedSelectionTerms);
  assert.doesNotMatch(filterBar, removedSelectionTerms);
  assert.match(page, /onDeleteMovement=\{handleDelete\}/);
});

test("change-status row menu uses the shared dropdown primitives", async () => {
  const [table, row, rowMenu] = await Promise.all([
    readFeatureFile("components/MovementsTableView.tsx"),
    readFeatureFile("components/MovementsTableRow.tsx"),
    readFeatureFile("components/MovementsTableRowMenu.tsx"),
  ]);

  assert.match(rowMenu, /from "@\/shared\/components\/ui\/dropdown-menu"/);
  assert.match(rowMenu, /<DropdownMenu>/);
  assert.match(rowMenu, /<DropdownMenuTrigger asChild>/);
  assert.match(rowMenu, /<DropdownMenuContent align="end"/);
  assert.match(rowMenu, /<DropdownMenuItem/);
  assert.match(rowMenu, /aria-label=\{\$ui\("Actions for \{\{name\}\}"/);
  // The trigger is the shared Button; the open state uses the design-token accent, not a brand hex.
  assert.match(rowMenu, /variant="ghost"/);
  assert.match(rowMenu, /size="icon-sm"/);
  assert.match(rowMenu, /data-\[state=open\]:bg-accent/);
  assert.match(rowMenu, /ri-settings-3-line/);
  assert.doesNotMatch(rowMenu, /\bisOpen\b|\bactionRef\b|\bonToggle\b/);

  assert.doesNotMatch(table, /openDropdownId|actionRef|onToggleDropdown|mousedown/);
  assert.doesNotMatch(row, /openDropdownId|actionRef|onToggleDropdown|mousedown/);
});

test("change-status table uses the larger readable layout", async () => {
  const [table, row, rowMenu] = await Promise.all([
    readFeatureFile("components/MovementsTableView.tsx"),
    readFeatureFile("components/MovementsTableRow.tsx"),
    readFeatureFile("components/MovementsTableRowMenu.tsx"),
  ]);

  assert.match(table, /min-w-\[2000px\].*text-sm/);
  assert.match(table, /py-3\.5 px-4 select-none/);
  assert.match(row, /border-border text-sm text-foreground/);
  assert.match(row, /w-10 h-10 rounded-full/);
  assert.match(row, /px-2\.5 py-1 rounded text-xs/);
  // Icon-only action trigger: the shared compact Button with the gear, no chevron.
  assert.match(rowMenu, /<Button[\s\S]*size="icon-sm"/);
  assert.doesNotMatch(rowMenu, /ri-arrow-down-s-line/);
});

test("change-status row menu hides Delete for the Join record", async () => {
  const rowMenu = await readFeatureFile("components/MovementsTableRowMenu.tsx");
  assert.match(rowMenu, /const isJoin = m\.title\?\.trim\(\)\.toLowerCase\(\) === "join"/);
  // View and Edit stay available; Delete is rendered only for non-Join records.
  assert.match(rowMenu, /\{onEdit && \(/);
  assert.match(rowMenu, /\{onDelete && !isJoin && \(/);
});
