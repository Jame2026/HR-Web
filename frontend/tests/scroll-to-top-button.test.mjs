import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const srcRoot = new URL("../src/", import.meta.url);
const readSource = (path) => readFile(new URL(path, srcRoot), "utf8");

test("all scroll-to-top entry points use the shared control", async () => {
  const [layout, employeeEditor, missionPage] = await Promise.all([
    readSource("components/layout/AppLayout.tsx"),
    readSource("features/employees-hr/employees/components/AddEmployeeModal.tsx"),
    readSource("features/missions/pages/ViewMissionDetailPage.tsx"),
  ]);

  assert.match(layout, /import ScrollToTopButton/);
  assert.equal((layout.match(/<ScrollToTopButton\s*\/>/g) || []).length, 1);
  // The floating control is not shown on the employee directory page.
  assert.match(layout, /const showScrollToTop = location\.pathname !== "\/employees";/);
  assert.match(layout, /\{showScrollToTop && <ScrollToTopButton \/>\}/);
  assert.match(employeeEditor, /<ScrollToTopButton scrollContainerRef=\{formScrollRef\} position="absolute" \/>/);
  assert.match(employeeEditor, /z-30/);
  assert.doesNotMatch(missionPage, /ViewMissionScrollTop|Scroll To Top Button/);
});

test("the shared control matches the circular progress reference", async () => {
  const button = await readSource("components/ScrollToTopButton.tsx");

  assert.match(button, /position = "fixed"/);
  assert.match(button, /size-14/);
  assert.match(button, /rounded-full/);
  assert.match(button, /bg-white/);
  assert.match(button, /shadow-\[0_10px_30px/);
  assert.match(button, /stroke-slate-700/);
  assert.match(button, /strokeDasharray=\{CIRCUMFERENCE\}/);
  assert.match(button, /strokeDashoffset=\{CIRCUMFERENCE \* \(1 - progress \/ 100\)\}/);
  assert.match(button, /M6 10l6-6 6 6M12 4v16/);
  assert.match(button, /focus-visible:ring-2/);
});

test("scroll progress supports both the window and internal containers", async () => {
  const button = await readSource("components/ScrollToTopButton.tsx");

  assert.match(button, /container\.scrollHeight - container\.clientHeight/);
  assert.match(button, /document\.documentElement\.scrollHeight - window\.innerHeight/);
  assert.match(button, /scrollTarget\.scrollTo\(\{/);
  assert.match(button, /behavior: "smooth"/);
});
