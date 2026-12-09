import assert from "node:assert/strict";
import test from "node:test";
import {
  buildAnalytics,
  emptyAnalytics,
  kpiDayLabel,
} from "../src/features/dashboard-analytics-reports/analytics/deriveAnalytics.ts";

/** One raw API row, shaped as GET /analytics/attendance-records returns it. */
function row(overrides = {}) {
  return {
    id: 1,
    employee_id: "EMP-001",
    date: "2026-12-08",
    clock_in: "08:00:00",
    clock_out: "17:00:00",
    status: "ontime",
    late_minutes: 0,
    notes: null,
    deleted_at: null,
    employees: {
      first_name: "Chem",
      last_name: "Khoeur",
      employee_code: "EMP-001",
      department: "Operations",
      role: "Employee",
      branches: { name: "HQ" },
    },
    ...overrides,
  };
}

const filters = { dateFrom: "2026-12-01", dateTo: "2026-12-31", branchId: "", department: "" };

test("KPIs count unique employees and read presence from the newest recorded day", () => {
  const rows = [
    row({ id: 1, employee_id: "EMP-001", date: "2026-12-07", status: "ontime" }),
    row({ id: 2, employee_id: "EMP-002", date: "2026-12-07", status: "late", late_minutes: 25 }),
    // Newest day: one present, one absent.
    row({ id: 3, employee_id: "EMP-001", date: "2026-12-08", status: "ontime" }),
    row({
      id: 4,
      employee_id: "EMP-003",
      date: "2026-12-08",
      status: "absent",
      clock_in: null,
      clock_out: null,
    }),
  ];

  const { kpis } = buildAnalytics(rows, filters, "en-US");
  assert.equal(kpis.totalEmployees, 3, "unique employees across the range");
  assert.equal(kpis.presentToday, 1, "newest day only");
  assert.equal(kpis.lateArrivals, 0);
  assert.equal(kpis.absentEmployees, 1);
});

test("overall rate counts late staff as present", () => {
  const rows = [
    row({ id: 1, status: "ontime" }),
    row({ id: 2, employee_id: "EMP-002", status: "late", late_minutes: 10 }),
    row({ id: 3, employee_id: "EMP-003", status: "absent", clock_in: null }),
    row({ id: 4, employee_id: "EMP-004", status: "absent", clock_in: null }),
  ];
  const { overallRate } = buildAnalytics(rows, filters, "en-US");
  // 2 of 4 showed up -> 50%.
  assert.equal(overallRate, 50);
});

test("the distribution does not double count half days", () => {
  const rows = [
    row({ id: 1, status: "ontime" }),
    row({ id: 2, employee_id: "EMP-002", status: "half_day" }),
    row({ id: 3, employee_id: "EMP-003", status: "late", late_minutes: 5 }),
  ];
  const { distribution } = buildAnalytics(rows, filters, "en-US");
  const byKey = Object.fromEntries(distribution.map((slice) => [slice.key, slice.value]));
  assert.equal(byKey.present, 1, "half day must not also count as on time");
  assert.equal(byKey.halfDay, 1);
  assert.equal(byKey.late, 1);
  const total = distribution.reduce((sum, slice) => sum + slice.value, 0);
  assert.equal(total, 3, "slices must add up to the record count");
});

test("department filter narrows every widget", () => {
  const rows = [
    row({ id: 1, status: "ontime" }),
    row({
      id: 2,
      employee_id: "EMP-002",
      status: "absent",
      clock_in: null,
      employees: { first_name: "A", last_name: "B", employee_code: "EMP-002", department: "Finance", role: "Employee", branches: { name: "HQ" } },
    }),
  ];
  const all = buildAnalytics(rows, filters, "en-US");
  assert.equal(all.records.length, 2);

  const finance = buildAnalytics(rows, { ...filters, department: "Finance" }, "en-US");
  assert.equal(finance.records.length, 1);
  assert.equal(finance.records[0].department, "Finance");
});

test("employee search narrows every widget by name or code", () => {
  const rows = [
    row({ id: 1 }),
    row({
      id: 2,
      employee_id: "EMP-002",
      employees: { first_name: "Dara", last_name: "Sok", employee_code: "EMP-002", department: "Finance", role: "Employee", branches: { name: "HQ" } },
    }),
  ];
  const byName = buildAnalytics(rows, { ...filters, search: "sok" }, "en-US");
  assert.equal(byName.records.length, 1);
  assert.equal(byName.records[0].employeeCode, "EMP-002");
  assert.equal(byName.kpis.totalEmployees, 1);

  const byCode = buildAnalytics(rows, { ...filters, search: "EMP-001" }, "en-US");
  assert.equal(byCode.records.length, 1);
  assert.equal(byCode.records[0].employeeName, "Khoeur Chem");
});

test("missing check-outs become exceptions, newest first", () => {
  const rows = [
    // Newest recorded day: still open, so the employee may simply be working.
    row({ id: 1, date: "2026-12-08", clock_in: "08:10:00", clock_out: null, status: "ontime" }),
    // A past day with no check-out is a real exception.
    row({ id: 2, date: "2026-12-07", clock_in: "08:00:00", clock_out: null, status: "ontime" }),
    row({ id: 3, date: "2026-12-06", status: "late", late_minutes: 40 }),
  ];
  const { exceptions } = buildAnalytics(rows, filters, "en-US");
  assert.equal(exceptions.length, 2);
  assert.equal(exceptions[0].kind, "missingCheckout", "newest date sorts first");
  assert.equal(exceptions[0].date, "2026-12-07");
  assert.equal(exceptions[0].detail, "8:00 AM");
  assert.equal(exceptions[1].kind, "late");
  assert.equal(exceptions[1].detail, "40m");
});

test("an open punch on the newest recorded day is not an exception", () => {
  const rows = [row({ id: 1, date: "2026-12-08", clock_in: "08:10:00", clock_out: null, status: "ontime" })];
  const { exceptions } = buildAnalytics(rows, filters, "en-US");
  assert.equal(exceptions.length, 0, "the employee may still be working");
});

test("month over month compares the same number of elapsed days", () => {
  const rows = [
    // Current month: 2 days logged.
    row({ id: 1, employee_id: "EMP-001", date: "2026-12-08", status: "ontime" }),
    row({ id: 2, employee_id: "EMP-002", date: "2026-12-08", status: "absent", clock_in: null }),
    row({ id: 3, employee_id: "EMP-001", date: "2026-12-07", status: "ontime" }),
    // Previous month: only the first 2 days fall in the window.
    row({ id: 4, employee_id: "EMP-001", date: "2026-11-30", status: "ontime" }),
    row({ id: 5, employee_id: "EMP-001", date: "2026-11-29", status: "ontime" }),
    row({ id: 6, employee_id: "EMP-002", date: "2026-11-28", status: "absent", clock_in: null }),
  ];
  const { monthly } = buildAnalytics(
    rows,
    { ...filters, dateFrom: "2026-11-01", dateTo: "2026-12-31" },
    "en-US",
  );
  assert.equal(monthly.currentDays, 2);
  assert.equal(monthly.currentRate, 66.7, "2 present + ... of 3 rows");
  assert.equal(monthly.currentLabel, "Dec 2026");
  assert.equal(monthly.previousLabel, "Nov 2026");
});

test("formats employee codes, hours and late durations", () => {
  const rows = [row({ late_minutes: 134, clock_out: "18:30:00" })];
  const { records } = buildAnalytics(rows, filters, "en-US");
  assert.equal(records[0].employeeCode, "EMP-001");
  assert.equal(records[0].employeeName, "Khoeur Chem");
  assert.equal(records[0].hours, 10.5);
});

test("the table shows the employee code while identity stays the UUID", () => {
  const uuid = "dd6b0164-598c-40d5-87de-fbd594b9df88";
  const rows = [
    row({ id: 1, employee_id: uuid }),
    // A second row for the same employee must not inflate the headcount.
    row({ id: 2, employee_id: uuid, date: "2026-12-07" }),
    row({ id: 3, employee_id: "2c842d77-e271-47cd-966b-846d766e4cf3", employees: { first_name: "K", last_name: "Chem", employee_code: "EMP-009", department: "Operations", role: "Employee", branches: { name: "HQ" } } }),
  ];
  const { records, kpis } = buildAnalytics(rows, filters, "en-US");
  assert.equal(records[0].employeeCode, "EMP-001", "display code comes from employees.employee_code");
  assert.equal(records[0].employeeId, uuid, "navigation keeps the UUID");
  assert.equal(records[0].employeeCode.includes("dd6b0164"), false, "the UUID must never leak into the code column");
  assert.equal(kpis.totalEmployees, 2, "counted by UUID, not by repeated rows");
});

test("an employee without a code falls back instead of showing the UUID", () => {
  const rows = [row({ employees: { first_name: "Chem", last_name: "Khoeur", employee_code: null, department: "Operations", role: "Employee", branches: { name: "HQ" } } })];
  const { records } = buildAnalytics(rows, filters, "en-US");
  assert.equal(records[0].employeeCode, "—");
  assert.equal(records[0].employeeId, "EMP-001");
});

test("emptyAnalytics reports failure instead of fake zeros", () => {
  const empty = emptyAnalytics();
  assert.equal(empty.failed, true);
  assert.equal(empty.records.length, 0);
  assert.equal(empty.trend.length, 0);
});

test("an empty range does not divide by zero", () => {
  const payload = buildAnalytics([], filters, "en-US");
  assert.equal(payload.overallRate, 0);
  assert.equal(payload.failed, false, "no rows is not a failure");
  assert.equal(payload.kpis.totalEmployees, 0);
});

test("the KPI subtitle names the real day instead of claiming Today", () => {
  // Counts come from the newest day with records, which is not always today.
  assert.equal(kpiDayLabel("2026-12-08", "2026-12-08", "en-US"), "Today");

  // A stale range must say which day it is reporting, not "Today".
  // en-US renders the short day as "Dec 5".
  assert.equal(kpiDayLabel("2026-12-05", "2026-12-08", "en-US"), "Dec 5");
  assert.notEqual(kpiDayLabel("2026-12-05", "2026-12-08", "en-US"), "Today");

  // No rows at all: the caller falls back to its own wording.
  assert.equal(kpiDayLabel("", "2026-12-08", "en-US"), "");
});
