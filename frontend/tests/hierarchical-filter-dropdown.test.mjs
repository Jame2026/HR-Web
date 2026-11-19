import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

const [hierarchical, employeesDropdown, attendanceMenu, flyoutPanel] =
  await Promise.all([
    read('../src/shared/components/ui/hierarchical-filter-dropdown.tsx'),
    read('../src/features/employees-hr/employees/components/EmployeesFilterDropdown.tsx'),
    read(
      '../src/features/attendance-scheduling/attendance-logs/components/filters/FilterFlyoutMenu.tsx'
    ),
    read(
      '../src/features/employees-hr/employees/components/filter/EmployeesFilterFlyoutPanel.tsx'
    ),
  ]);

test('HierarchicalFilterDropdown aligns main dropdown directly below the parent filter button', () => {
  // Trigger button
  assert.match(hierarchical, /ri-arrow-down-s-line/);
  assert.match(hierarchical, /aria-haspopup="true"/);

  // Main dropdown placement: left-0, top-full, mt-2, z-50 with the shared panel frame
  assert.match(hierarchical, /left-0 top-full/);
  assert.match(hierarchical, /mt-2/);
  assert.match(hierarchical, /rounded-md border border-border bg-card/);
  assert.match(hierarchical, /shadow-lg/);
  assert.match(
    hierarchical,
    /"absolute left-0 top-full z-50 mt-2 rounded-md border border-border bg-card py-1 shadow-lg"/
  );

  // Width split: 240px parent, viewport-clamped on mobile
  assert.match(hierarchical, /isMobile \? "w-\[calc\(100vw-2rem\)\]" : "w-60"/);
  assert.doesNotMatch(hierarchical, /\b(?:animate-in|fade-in|zoom-in|duration-100)\b/);
});

test('HierarchicalFilterDropdown renders parent categories with right arrow indicators and active highlight', () => {
  // Parent category items have right-pointing arrows
  assert.match(hierarchical, /ri-arrow-right-s-line/);

  // Active parent item is visibly highlighted
  assert.match(hierarchical, /bg-primary\/10 text-primary font-medium/);

  // Selected-but-closed category gets the subtle highlight
  assert.match(hierarchical, /bg-primary\/5 font-medium text-foreground/);

  // Count badge
  assert.match(
    hierarchical,
    /inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1\.5 text-\[11px\] font-semibold leading-none text-primary-foreground/
  );
});

test('HierarchicalFilterDropdown positions desktop child submenu relative to the parent category item', () => {
  // Submenu is rendered inside or anchored to the relative parent item
  assert.match(hierarchical, /ref=\{\(el\) => \{\s*itemRefs\.current\[cat\.id\] = el;\s*\}\}/);
  assert.match(hierarchical, /style=\{\{\s*top: topOffset,\s*\}\}/);

  // Submenu opens beside parent item with a 4px gap and hover hit-area bridges
  assert.match(
    hierarchical,
    /openSide === "left"\s*\?\s*"right-full mr-1 before:absolute before:inset-y-0 before:-right-1 before:w-1 before:content-\[''\]"\s*:\s*"left-full ml-1 before:absolute before:inset-y-0 before:-left-1 before:w-1 before:content-\[''\]"/
  );
});

test('HierarchicalFilterDropdown implements dynamic positioning with screen bounds detection', () => {
  // Space checks for right vs left opening
  assert.match(hierarchical, /spaceRight < submenuWidth \+ minMargin && spaceLeft >= submenuWidth/);
  assert.match(hierarchical, /setOpenSide\("left"\)/);
  assert.match(hierarchical, /setOpenSide\("right"\)/);

  // Vertical boundary check against viewport bottom
  assert.match(hierarchical, /spaceBelow < submenuHeight \+ minMargin/);
  assert.match(hierarchical, /setTopOffset\(-Math\.min\(overflow, maxShiftUp\)\)/);
});

test('HierarchicalFilterDropdown implements mobile drill-down navigation with Back button', () => {
  // Drill-down view states
  assert.match(hierarchical, /const \[mobileView, setMobileView\] = useState<"categories" \| "submenu">/);

  // Back button in drill-down mode
  assert.match(hierarchical, /ri-arrow-left-s-line text-base/);
  assert.match(hierarchical, /setMobileView\("categories"\)/);
  assert.match(hierarchical, /\{\$ui\("Back"\)\}/);
});

test('EmployeesFilterDropdown delegates to HierarchicalFilterDropdown with all 7 categories', () => {
  assert.match(employeesDropdown, /import \{[^}]*HierarchicalFilterDropdown[^}]*\} from "@\/shared\/components\/ui\/hierarchical-filter-dropdown"/);
  assert.match(employeesDropdown, /<HierarchicalFilterDropdown/);
  assert.match(employeesDropdown, /buttonLabel="Filter"/);

  for (const cat of ['BU', 'Site', 'Division', 'Department', 'Position', 'Employee Type', 'Employee Level']) {
    assert.match(employeesDropdown, new RegExp(`label: "${cat}"`));
  }
});

test('FilterFlyoutMenu delegates to HierarchicalFilterDropdown and supports onOpenChange', () => {
  assert.match(attendanceMenu, /import \{[^}]*HierarchicalFilterDropdown[^}]*\} from "@\/shared\/components\/ui\/hierarchical-filter-dropdown"/);
  assert.match(attendanceMenu, /<HierarchicalFilterDropdown/);
  assert.match(attendanceMenu, /onOpenChange=\{onOpenChange\}/);

  for (const cat of ['BU', 'Site', 'Division', 'Department', 'Position', 'Employee Type', 'Employee Level']) {
    assert.match(attendanceMenu, new RegExp(`label: "${cat}"`));
  }
});

test('EmployeesFilterFlyoutPanel supports custom className and retains search, all, load more, apply, and reset', () => {
  assert.match(flyoutPanel, /className\?: string/);
  assert.match(
    flyoutPanel,
    /className=\{cn\(\s*"flex w-80 max-w-\[calc\(100vw-2rem\)\] flex-col rounded-md border border-border bg-card text-sm leading-5 text-foreground shadow-lg",\s*className\s*\)\}/
  );

  // Shared row rhythm and control sizing
  assert.match(flyoutPanel, /flex min-h-10/);
  assert.match(flyoutPanel, /px-3/);
  assert.match(flyoutPanel, /h-9/);
  assert.match(flyoutPanel, /border-t border-border/);
  assert.match(hierarchical, /min-h-10/);
  assert.match(hierarchical, /text-sm leading-5/);

  assert.match(flyoutPanel, /ri-search-line/);
  assert.match(flyoutPanel, /handleToggleAllOrFiltered/);
  assert.match(flyoutPanel, /Select All Matches/);
  assert.match(flyoutPanel, /Load More/);
  assert.match(flyoutPanel, /ri-filter-3-fill/);
  assert.match(flyoutPanel, /ri-refresh-line/);
});
