import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const srcRoot = new URL("../src/", import.meta.url);
const readSource = (path) => readFile(new URL(path, srcRoot), "utf8");

test("the app layout mounts one shared scroll-to-top button", async () => {
  const [layout, missionPage] = await Promise.all([
    readSource("components/layout/AppLayout.tsx"),
    readSource("features/missions/pages/ViewMissionDetailPage.tsx"),
  ]);

  assert.match(layout, /import ScrollToTopButton/);
  assert.equal((layout.match(/<ScrollToTopButton\s*\/>/g) || []).length, 1);
  assert.doesNotMatch(missionPage, /ViewMissionScrollTop|Scroll To Top Button/);
});

test("the shared control uses the compact circular design", async () => {
  const button = await readSource("components/ScrollToTopButton.tsx");

  assert.match(button, /size-12/);
  assert.match(button, /rounded-full/);
  assert.match(button, /bg-slate-50/);
  assert.match(button, /border border-slate-400/);
  assert.match(button, /text-slate-500/);
  assert.match(button, /M6 10l6-6 6 6M12 4v16/);
  assert.match(button, /focus-visible:ring-2/);
  assert.doesNotMatch(button, /Progress Ring|strokeDashoffset|bg-gradient/);
});
