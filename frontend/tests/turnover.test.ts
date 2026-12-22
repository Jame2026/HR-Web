import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport, type Report } from "../src/features/employees-hr/turnover/report";

const t = (label: string) => label;
const entries = (count: number) => Array.from({ length: count }, () => ({ name: null, date: "2026-10-01" }));

function branch(id: string, opening: number, joins: number, exits: number) {
    return {
        id,
        name: id,
        opening: entries(opening),
        closing: entries(opening + joins - exits),
        joins: entries(joins),
        exits: entries(exits),
        incoming: [],
        outgoing: [],
        missing: 0,
    };
}

const report: Report = {
    month: "2026-10",
    through: "2026-10-31",
    columns: [branch("A", 17, 8, 1), branch("B", 111, 4, 8), branch("Empty", 0, 0, 0)],
};

test("all staff uses combined headcounts and the same exit entries as the drill-down", () => {
    const view = buildReport(report, "", t)!;
    const { cells } = view.summary;
    assert.equal(view.groups.length, 4);
    assert.equal(cells.closing.value, 131);
    assert.equal(cells.average.value, 129.5);
    assert.equal(cells.exits.entries.length, 9);
    assert.equal(cells.rate.value, "6.95%");
});

test("one selected branch supplies its own summary without an extra total", () => {
    const view = buildReport(report, "A", t)!;
    assert.deepEqual(view.groups, [view.summary]);
    assert.equal(view.summary.cells.rate.value, "4.88%");
    assert.equal(view.rows.length, 8);
});

test("zero headcount has no rate and no visible branches produce no report", () => {
    assert.equal(buildReport(report, "Empty", t)?.summary.cells.rate.value, "N/A");
    assert.equal(buildReport({ ...report, columns: [] }, "", t), null);
});
