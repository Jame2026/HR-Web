import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const frontendRoot = path.resolve(import.meta.dirname, "..");
const rowSrc = fs.readFileSync(
  path.join(
    frontendRoot,
    "src/features/attendance-scheduling/attendance-logs/components/AttendanceTableRow.tsx",
  ),
  "utf8",
);

/**
 * Mirrors resolveLateness in AttendanceTableRow.tsx.
 *
 * The browser re-derives lateness from clock_in against the scheduled start, so an
 * exemption that only clears the stored columns is not enough: without the guard the
 * badge reappears. These cases pin that guard.
 */
function resolveLateness(r, scheduledStartMin, clockInMin, lateGraceMinutes) {
  if (r.late_exempt) return { isLate: false, lateMinutesToDisplay: 0 };
  const shiftLateGrace = lateGraceMinutes ?? 15;
  const rawLateMinutes = clockInMin != null && scheduledStartMin != null ? clockInMin - scheduledStartMin : 0;
  const isDynamicLate = rawLateMinutes > shiftLateGrace;
  const isLate = isDynamicLate || (r.status === "late" && (clockInMin == null || scheduledStartMin == null));
  const lateMinutesToDisplay = isDynamicLate ? rawLateMinutes : (r.late_minutes || 0);
  return { isLate, lateMinutesToDisplay };
}

test("the guard really is in the component, ahead of the dynamic recompute", () => {
  const guard = rowSrc.indexOf("if (r.late_exempt) return { isLate: false, lateMinutesToDisplay: 0 };");
  const recompute = rowSrc.indexOf("const isDynamicLate = rawLateMinutes > shiftLateGrace;");
  assert.ok(guard > -1, "the late_exempt guard is missing from AttendanceTableRow");
  assert.ok(recompute > -1, "the dynamic recompute moved; this test needs updating");
  assert.ok(guard < recompute, "the guard must come before the recompute or the badge returns");
});

test("exempt: an hour past the shift start shows no Late badge", () => {
  const record = { late_exempt: true, status: "ontime", late_minutes: 0 };
  const info = resolveLateness(record, 480, 540, 15);
  assert.equal(info.isLate, false);
  assert.equal(info.lateMinutesToDisplay, 0);
});

test("exempt: still clean even when the stored row says late", () => {
  // A row written before the exemption, or by a path that bypasses it.
  const record = { late_exempt: true, status: "late", late_minutes: 60 };
  const info = resolveLateness(record, 480, 540, 15);
  assert.equal(info.isLate, false);
  assert.equal(info.lateMinutesToDisplay, 0);
});

test("exempt: no arrival minute of the morning produces a badge", () => {
  const record = { late_exempt: true, status: "late", late_minutes: 120 };
  for (let clockIn = 420; clockIn <= 780; clockIn += 1) {
    const info = resolveLateness(record, 480, clockIn, 15);
    assert.equal(info.isLate, false, `badge shown for clock-in minute ${clockIn}`);
  }
});

test("not exempt: an hour past the start still shows Late 60m", () => {
  const record = { status: "late", late_minutes: 60 };
  const info = resolveLateness(record, 480, 540, 15);
  assert.equal(info.isLate, true);
  assert.equal(info.lateMinutesToDisplay, 60);
});

test("not exempt: the 08:14 / 08:15 grace boundary is unchanged", () => {
  const record = { status: "ontime", late_minutes: 0 };
  assert.equal(resolveLateness(record, 480, 494, 15).isLate, false);
  assert.equal(resolveLateness(record, 480, 496, 15).isLate, true);
});

test("a missing late_exempt field behaves exactly as before", () => {
  for (const flag of [undefined, null, false]) {
    const record = { late_exempt: flag, status: "late", late_minutes: 60 };
    assert.equal(resolveLateness(record, 480, 540, 15).isLate, true, `flag ${JSON.stringify(flag)} wrongly exempted`);
  }
});
