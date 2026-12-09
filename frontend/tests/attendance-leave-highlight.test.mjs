import assert from "node:assert/strict";
import test from "node:test";

import {
  buildLeaveIndex,
  clockedInDuringLeave,
  coversHalf,
  leaveKey,
  leaveOverridesDay,
  onLeaveLabel,
} from "../src/features/attendance-scheduling/attendance-logs/services/attendanceLeaveIndex.ts";

const annual = (overrides = {}) => ({
  id: "leave-1",
  typeCode: "AL",
  typeName: "Annual Leave",
  color: "#10B981",
  status: "approved",
  portion: "FULL",
  ...overrides,
});

const day = (overrides = {}) => ({
  ...annual(),
  employeeId: "emp-1",
  date: "2026-12-09",
  ...overrides,
});

test("a key is one employee on one date, ignoring any time part", () => {
  assert.equal(leaveKey("emp-1", "2026-12-09"), "emp-1_2026-12-09");
  assert.equal(leaveKey("emp-1", "2026-12-09T00:00:00.000Z"), "emp-1_2026-12-09");
});

test("a two-day approved annual leave highlights both dates, not the day between people", () => {
  const index = buildLeaveIndex([
    day({ date: "2026-12-07" }),
    day({ date: "2026-12-08" }),
  ]);
  assert.equal(index.size, 2);
  assert.equal(index.get("emp-1_2026-12-07")?.typeCode, "AL");
  assert.equal(index.get("emp-1_2026-12-08")?.typeCode, "AL");
  assert.equal(index.get("emp-2_2026-12-07"), undefined);
});

test("approved outranks pending when both cover the same day", () => {
  const index = buildLeaveIndex([
    day({ id: "pending", status: "pending" }),
    day({ id: "approved", status: "approved" }),
  ]);
  assert.equal(index.get("emp-1_2026-12-09")?.status, "approved");
});

test("approved leave on a working day replaces an absent day", () => {
  assert.equal(
    leaveOverridesDay({ hasLeave: true, isHoliday: false, isOffDay: false, isFuture: false }),
    true,
  );
});

test("leave over a Sunday is not highlighted, because Sunday is a rest day", () => {
  assert.equal(
    leaveOverridesDay({ hasLeave: true, isHoliday: false, isOffDay: true, isFuture: false }),
    false,
  );
});

test("a public holiday outranks leave", () => {
  assert.equal(
    leaveOverridesDay({ hasLeave: true, isHoliday: true, isOffDay: false, isFuture: false }),
    false,
  );
});

test("future leave is not highlighted yet", () => {
  assert.equal(
    leaveOverridesDay({ hasLeave: true, isHoliday: false, isOffDay: false, isFuture: true }),
    false,
  );
});

test("a day with no leave keeps its normal attendance status", () => {
  assert.equal(
    leaveOverridesDay({ hasLeave: false, isHoliday: false, isOffDay: false, isFuture: false }),
    false,
  );
});

test("a full-day leave clears both halves", () => {
  assert.equal(coversHalf(annual(), "morning"), true);
  assert.equal(coversHalf(annual(), "afternoon"), true);
});

test("an AM half-day leave leaves the afternoon rules untouched", () => {
  const leave = annual({ portion: "AM" });
  assert.equal(coversHalf(leave, "morning"), true);
  assert.equal(coversHalf(leave, "afternoon"), false);
});

test("a PM half-day leave leaves the morning rules untouched", () => {
  const leave = annual({ portion: "PM" });
  assert.equal(coversHalf(leave, "morning"), false);
  assert.equal(coversHalf(leave, "afternoon"), true);
});

test("clocking in on a full day of approved leave is flagged for HR review", () => {
  assert.equal(clockedInDuringLeave(annual(), true), true);
});

test("a punch without leave, or leave without a punch, is not flagged", () => {
  assert.equal(clockedInDuringLeave(null, true), false);
  assert.equal(clockedInDuringLeave(annual(), false), false);
});

test("a punch during a half-day leave is not flagged as a full-day conflict", () => {
  assert.equal(clockedInDuringLeave(annual({ portion: "AM" }), true), false);
});

test("a punch on pending leave is not flagged as a conflict", () => {
  assert.equal(clockedInDuringLeave(annual({ status: "pending" }), true), false);
});

test("the badge label names the type and the half", () => {
  assert.equal(onLeaveLabel(annual()), "On leave – Annual Leave");
  assert.equal(onLeaveLabel(annual({ portion: "PM" })), "On leave – Annual Leave (PM)");
  assert.equal(
    onLeaveLabel(annual({ status: "pending", typeName: "Sick Leave" })),
    "Leave pending – Sick Leave",
  );
});
