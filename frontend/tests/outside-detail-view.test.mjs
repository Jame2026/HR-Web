import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

const detailView = readFrontend("src/features/working-outside/components/OutsideWorkDetailView.tsx");
const types = readFrontend("src/features/working-outside/types.ts");
const page = readFrontend("src/features/working-outside/page.tsx");

test("the Working Outside detail view no longer offers Check Out", () => {
  // Checking out from a record you are merely viewing would record the viewer's
  // GPS and photo as the employee's proof, so the action was removed entirely.
  assert.doesNotMatch(detailView, /onCheckOut/);
  assert.doesNotMatch(detailView, /\$ui\("Check Out"\)/);
  assert.doesNotMatch(detailView, /ri-logout-circle-r-line/);
});

test("the removed prop is gone from the type and the mount", () => {
  const detailProps = types.match(/export interface OutsideWorkDetailViewProps \{[\s\S]*?\n\}/);
  assert.ok(detailProps, "OutsideWorkDetailViewProps should exist");
  assert.doesNotMatch(detailProps[0], /onCheckOut/);

  // The table view keeps its row action; only the detail-view mount lost the prop.
  const detailMount = page.match(/<OutsideWorkDetailView[\s\S]*?\/>/);
  assert.ok(detailMount, "the detail view should still be mounted");
  assert.doesNotMatch(detailMount[0], /onCheckOut/);
  assert.match(page, /<OutsideWorkTableView[\s\S]*?onCheckOut=/);
});

test("the detail view still renders Back and the status badge", () => {
  assert.match(detailView, /onClick=\{onBack\}/);
  assert.match(detailView, /\$ui\("Back"\)/);
  // Status still distinguishes in-progress from done records.
  assert.match(detailView, /record\.work_status === "checked_in"/);
});
