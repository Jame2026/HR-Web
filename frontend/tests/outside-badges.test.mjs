import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { outsideCheckoutDetails } from "../src/features/attendance-scheduling/attendance-logs/outsideCheckoutDetails.ts";
import { isOutsideWorkAttendance } from "../src/features/attendance-scheduling/attendance-logs/components/outsideWorkDetails.ts";

const frontendRoot = path.resolve(import.meta.dirname, "..");
const chipSrc = fs.readFileSync(
  path.join(
    frontendRoot,
    "src/features/attendance-scheduling/attendance-logs/components/OutsideWorkChip.tsx",
  ),
  "utf8",
);

function visibleBadges(record) {
  // Mirrors the two chip guards. Each returns null when it should not render.
  const outsideWork = isOutsideWorkAttendance(record) ? record.clock_in : null;
  const outside = outsideCheckoutDetails(record);
  const showOutside = Boolean(record.clock_out && outside);
  const showOutsideWork = Boolean(outsideWork) && !outside;
  return { showOutside, showOutsideWork };
}

test("an office check-in clocked out outside shows only the Outside badge", () => {
  const record = {
    clock_in: "08:20",
    clock_out: "15:52",
    notes: [
      "[Checkout location] Outside",
      "Outside checkout reason: Client visit",
      "Outside checkout location: Phnom Penh",
      "Outside checkout evidence: https://example.com/photo.jpg",
      "Outside checkout attachment: photo.jpg",
    ].join("\n"),
  };

  assert.ok(outsideCheckoutDetails(record), "the checkout should be detected as outside");
  assert.deepEqual(visibleBadges(record), { showOutside: true, showOutsideWork: false });
});

test("an outside-work check-in without an outside checkout keeps Outside Work", () => {
  const record = {
    clock_in: "08:00",
    clock_out: "17:00",
    notes: "Outside work: Client audit (Outside working)",
  };

  assert.equal(outsideCheckoutDetails(record), null);
  assert.deepEqual(visibleBadges(record), { showOutside: false, showOutsideWork: true });
});

test("an outside check-in that also clocked out outside shows exactly one badge", () => {
  // Both markers present: the earlier duplicate-badge case from the screenshot.
  const record = {
    clock_in: "08:00",
    clock_out: "17:00",
    notes: [
      "Outside work: Client audit (Outside working)",
      "[Checkout location] Outside",
      "Outside checkout reason: Client visit",
    ].join("\n"),
  };

  const badges = visibleBadges(record);
  assert.equal(
    [badges.showOutside, badges.showOutsideWork].filter(Boolean).length,
    1,
    "only one outside badge may render at a time",
  );
  assert.equal(badges.showOutside, true);
});

test("the Outside Work chip is suppressed through the shared checkout helper", () => {
  assert.match(chipSrc, /import \{ outsideCheckoutDetails \} from "\.\.\/outsideCheckoutDetails";/);
  assert.match(chipSrc, /if \(outsideCheckoutDetails\(record\)\) return null;/);
});
