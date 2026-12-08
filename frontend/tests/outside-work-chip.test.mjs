import assert from "node:assert/strict";
import test from "node:test";
import { isOutsideWorkAttendance } from "../src/features/attendance-scheduling/attendance-logs/components/outsideWorkDetails.ts";

test("detects every outside-work note shape written by the backend", () => {
  // outside-work-attendance.service.ts
  assert.equal(isOutsideWorkAttendance({ notes: "Outside work: Client audit (Outside working)" }), true);
  assert.equal(
    isOutsideWorkAttendance({ notes: "Outside work: Site survey (Auto checkout at 6:00 PM, shift end 5:00 PM)" }),
    true,
  );

  // split-day-attendance.service.ts
  assert.equal(isOutsideWorkAttendance({ notes: "[Work location] Outside" }), true);
  assert.equal(
    isOutsideWorkAttendance({ notes: "[Work location] Office + Outside\n[Outside session 42] Check-in 09:12" }),
    true,
  );
  assert.equal(
    isOutsideWorkAttendance({ notes: "[Outside session 42] Check-out 17:40" }),
    true,
  );

  // self-attendance.service.ts (left the office mid-day)
  assert.equal(
    isOutsideWorkAttendance({ notes: "[Checkout location] Outside\nOutside checkout reason: field visit" }),
    true,
  );
});

test("does not treat office punches, time requests, or empty notes as outside work", () => {
  assert.equal(isOutsideWorkAttendance({ notes: null }), false);
  assert.equal(isOutsideWorkAttendance({}), false);
  assert.equal(isOutsideWorkAttendance({ notes: "" }), false);
  assert.equal(isOutsideWorkAttendance({ notes: "Normal office punch" }), false);
  assert.equal(isOutsideWorkAttendance({ notes: "[Checkout location] Office" }), false);
  // A mixed day (office punch plus an outside session) is still outside work.
  assert.equal(
    isOutsideWorkAttendance({ notes: "[Work location] Office + Outside\nOutside session 7 ended at office 17:30" }),
    true,
  );
  assert.equal(isOutsideWorkAttendance({ notes: "[Time Request] approved late 09:30" }), false);
});
