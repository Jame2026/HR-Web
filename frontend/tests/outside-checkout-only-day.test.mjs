import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { attendanceRowBadges } from "../src/features/attendance-scheduling/attendance-logs/utils/attendanceRowBadges.ts";
import { outsideCheckoutDetails } from "../src/features/attendance-scheduling/attendance-logs/outsideCheckoutDetails.ts";

const frontendRoot = path.resolve(import.meta.dirname, "..");
const logsRoot = path.join(
  frontendRoot,
  "src/features/attendance-scheduling/attendance-logs",
);
const read = (rel) => fs.readFileSync(path.join(logsRoot, rel), "utf8");

const outsideCheckoutNotes = [
  "[Checkout location] Outside",
  "Outside checkout reason: Client visit",
  "Outside checkout location: Phnom Penh",
].join("\n");

/** A workday closed from outside with no earlier punch. */
const checkoutOnlyDay = {
  clock_in: null,
  clock_out: "15:40",
  notes: outsideCheckoutNotes,
};

function badgesFor(record, overrides = {}) {
  return attendanceRowBadges({
    status: "ontime",
    date: "2026-12-10",
    todayYMD: "2026-12-11",
    hasClockIn: Boolean(record.clock_in),
    hasClockOut: Boolean(record.clock_out),
    isHoliday: false,
    isSunday: false,
    isSaturday: false,
    isOffScheduled: false,
    totalShiftHours: 8,
    isLate: false,
    lateMinutes: 0,
    isEarlyLeave: false,
    clockOutMin: null,
    scheduledEndMin: null,
    storedEarlyMinutes: 0,
    isOutsideCheckoutOnly: !record.clock_in && Boolean(outsideCheckoutDetails(record)),
    ...overrides,
  });
}

test("a checkout-only outside day reads as an outside checkout, not a missing punch", () => {
  const badges = badgesFor(checkoutOnlyDay);
  assert.deepEqual(badges, [{ label: "Outside Checkout", status: "PRESENT" }]);
});

test("that day is reported as worked, so it never counts as an absence", () => {
  const [badge] = badgesFor(checkoutOnlyDay);
  assert.notEqual(badge.status, "ABSENT");
  assert.equal(badge.status, "PRESENT");
});

test("a genuine missing check-in is still reported as absent", () => {
  // A clock-out with no outside evidence stays a real missing punch.
  const badges = badgesFor({ clock_in: null, clock_out: "17:00", notes: null });
  assert.deepEqual(badges, [{ label: "No Clock in", status: "ABSENT" }]);

  const noPunches = badgesFor({ clock_in: null, clock_out: null, notes: null });
  assert.equal(noPunches[0].status, "ABSENT");
});

test("an office check-in clocked out outside keeps its normal badges", () => {
  const badges = badgesFor({ clock_in: "08:20", clock_out: "15:52", notes: outsideCheckoutNotes });
  assert.ok(
    badges.every((badge) => badge.label !== "Outside Checkout"),
    "a completed check-in/check-out day is not an outside-checkout-only day",
  );
});

test("both renderers pass the shared flag instead of re-deriving the rule", () => {
  assert.match(
    read("components/AttendanceTableRow.tsx"),
    /isOutsideCheckoutOnly: !hasClockIn && Boolean\(outsideCheckoutDetails\(r\)\)/,
  );
  assert.match(
    read("components/AttendanceCardItem.tsx"),
    /!r\.clock_in && r\.clock_out && outsideCheckoutDetails\(r\)/,
  );
  assert.match(read("components/AttendanceCardItem.tsx"), /badgeLabel = "Outside Checkout";/);
});

test("the checkout modal does not claim to reuse a check-in that never happened", () => {
  const modal = fs.readFileSync(
    path.resolve(
      frontendRoot,
      "src/features/working-outside/components/check-in-out/WorkingOutsideCheckInModal.tsx",
    ),
    "utf8",
  );

  // The "using your existing check-in" line is only truthful when a check-in exists.
  assert.match(
    modal,
    /liveContext\?\.clockIn\s*\?\s*'This checkout completes your workday using your existing check-in\.'/,
    "the existing-check-in claim must be gated on an actual check-in",
  );
  assert.match(modal, /This checkout closes today and records the day as an outside checkout\./);
});
