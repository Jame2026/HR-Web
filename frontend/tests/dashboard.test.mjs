import { test } from "node:test";
import assert from "node:assert/strict";
import { attendance, headcount, percent, workforce } from "../src/features/dashboard-analytics-reports/dashboard/metrics.ts";

const today = "2026-12-20";

test("dashboard distinguishes missing, restricted and zero metrics", () => {
  assert.equal(workforce({}, today, true).employees, undefined);
  assert.equal(workforce({ employees: [] }, today, false).employees, 0);
  assert.equal(workforce({ payroll: [] }, today, false).payroll, undefined);
  assert.equal(workforce({ payroll: [] }, today, true).payroll, 0);
  assert.equal(percent(0, 30), "0%");
  assert.equal(percent(5, 0), undefined);
  assert.equal(percent(undefined, 20), undefined);
});

test("active staff, posted positions, pending leave, paid month and distinct leave employees", () => {
  const leave = { employee_id: "a", start_date: today, end_date: today, status: "approved" };
  const data = workforce({
    employees: [
      { join_date: "2026-12-01", department: "HR" },
      { join_date: "2026-12-21", department: "HR" },
      { join_date: null, department: null },
    ],
    jobs: [{ status: "active" }, { status: "closed" }],
    leaveRequests: [leave, { ...leave, status: "recorded" }, { ...leave, status: "pending" },
      { ...leave, employee_id: "b", start_date: "2026-12-21" }],
    payroll: [{ status: "paid", month: "2026-12", net_pay: 67.5 },
      { status: "paid", month: "2026-11", net_pay: 40 }, { status: "pending", month: "2026-12", net_pay: 80 }],
  }, today, true);
  assert.deepEqual(data, { employees: 3, hires: 1, departments: 1, jobs: 1, onLeave: 1, pending: 1, payroll: 67.5, paid: 1 });
});

test("attendance uses recorded monthly statuses, distinct employees today and excludes other years and future dates", () => {
  const row = { employee_id: "a", status: "present", date: today };
  const result = attendance([row, { ...row, status: "late" }, { ...row, status: "leave" },
    { ...row, status: "absent" }, { ...row, date: "2026-12-21" }, { ...row, date: "2025-12-20" }], 2026, today);
  assert.equal(result.present, 1);
  assert.equal(result.months.length, 12);
  assert.deepEqual(result.months[11], { month: 11, present: 2, leave: 1, absent: 1 });
});

test("empty attendance is distinct from a truncated report", () => {
  assert.equal(attendance([], 2026, today).empty, true);
  assert.throws(() => attendance(Array(10000), 2026, today), /Incomplete/);
});

test("restricted headcount includes only active staff without implying zero hires or pay", () => {
  const result = headcount([{ status: "active", department: "HR" }, { status: "inactive", department: "IT" }]);
  assert.deepEqual(result, { employees: 1, departments: 1 });
  assert.throws(() => headcount(Array(10000)), /Incomplete/);
});
