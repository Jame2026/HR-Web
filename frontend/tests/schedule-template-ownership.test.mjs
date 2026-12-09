import assert from "node:assert/strict";
import test from "node:test";

import {
  assignedIds,
  buildTemplateOwnership,
  countActiveEmployees,
  duplicateTemplate,
  isTemplateActive,
  isUuid,
  withActiveTotals,
} from "../src/features/attendance-scheduling/schedule-templates/assignmentOwnership.ts";

const DAYS = { mon: "SH1", tue: "SH1", wed: "SH1", thu: "SH1", fri: "SH1", sat: "OFF", sun: "OFF" };

/** One template shaped as the template screen keeps it. */
function template(overrides = {}) {
	return {
		id: "11111111-1111-4111-8111-111111111111",
		title: "Day Shift",
		days: DAYS,
		total_employee: 0,
		assigned_employee_ids: [],
		status: "Active",
		...overrides,
	};
}

const EMP_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const EMP_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

test("an employee belongs to only one active template", () => {
	const day = template({ assigned_employee_ids: [EMP_A] });
	const night = template({ id: "22222222-2222-4222-8222-222222222222", title: "Night Shift" });

	const owners = buildTemplateOwnership([day, night], night.id);
	assert.equal(owners.get(EMP_A)?.templateId, day.id, "the owning template is reported");
	assert.equal(owners.get(EMP_A)?.templateTitle, "Day Shift");
	assert.equal(owners.get(EMP_A)?.isCurrent, false, "a different template is not the edited one");
});

test("the template being edited owns its own employees", () => {
	const day = template({ assigned_employee_ids: [EMP_A] });
	const owners = buildTemplateOwnership([day], day.id);
	assert.equal(owners.get(EMP_A)?.isCurrent, true, "its own roster stays selectable");
});

test("a disabled template holds nobody", () => {
	const disabled = template({ assigned_employee_ids: [EMP_A], status: "Disabled" });
	const owners = buildTemplateOwnership([disabled], disabled.id);
	assert.equal(owners.has(EMP_A), false, "a disabled template must not block the employee");
	assert.equal(isTemplateActive(disabled), false);
});

test("Total Employee counts only active assignments", () => {
	const active = template({ assigned_employee_ids: [EMP_A, EMP_B] });
	const disabled = template({ id: "22222222-2222-4222-8222-222222222222", assigned_employee_ids: [EMP_A], status: "Disabled" });
	assert.equal(countActiveEmployees(active), 2);
	assert.equal(countActiveEmployees(disabled), 0, "a disabled template reports zero");
});

test("the stored total is recomputed instead of trusted", () => {
	// A stale row from before the rule was enforced: it claims 5, the roster is 2.
	const stale = template({ total_employee: 5, assigned_employee_ids: [EMP_A, EMP_B] });
	const [normalized] = withActiveTotals([stale]);
	assert.equal(normalized.total_employee, 2);
});

test("duplicate employee ids are collapsed", () => {
	const duplicated = template({ assigned_employee_ids: [EMP_A, EMP_A, EMP_B, ""] });
	assert.deepEqual(assignedIds(duplicated), [EMP_A, EMP_B]);
});

test("a duplicated template starts without employees", () => {
	const source = template({ assigned_employee_ids: [EMP_A], total_employee: 1, status: "Disabled" });
	const copy = duplicateTemplate(source, "st-123", "2026-12-09T00:00:00.000Z");
	assert.deepEqual(copy.assigned_employee_ids, [], "copying the roster would break the rule");
	assert.equal(copy.total_employee, 0);
	assert.equal(copy.status, "Active");
	assert.equal(copy.id, "st-123");
	assert.equal(copy.title, "Day Shift (Copy)");
});

test("only UUID ids map to assignment rows", () => {
	assert.equal(isUuid(EMP_A), true);
	assert.equal(isUuid("st-1733875200000"), false, "a browser-minted id has no row");
	assert.equal(isUuid(""), false);
	assert.equal(isUuid(null), false);
});

test("the first active template wins when old data still overlaps", () => {
	// Legacy data: the same employee in two active templates.
	const day = template({ assigned_employee_ids: [EMP_A] });
	const night = template({ id: "22222222-2222-4222-8222-222222222222", title: "Night Shift", assigned_employee_ids: [EMP_A] });
	const owners = buildTemplateOwnership([day, night], night.id);
	assert.equal(owners.get(EMP_A)?.templateTitle, "Day Shift");
	assert.equal(owners.size, 1, "one owner per employee");
});
