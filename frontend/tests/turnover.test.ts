import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport, getDetails, type Report } from "../src/features/employees-hr/turnover/report";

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

test("internal transfers do not count as exits for branches or the total", () => {
    const columns = [
        { ...branch("OPS", 30, 3, 0), incoming: entries(2), outgoing: entries(3), closing: entries(32) },
        { ...branch("Other", 115, 2, 3), incoming: entries(3), outgoing: entries(2), closing: entries(115) },
    ];
    const data = { ...report, columns };
    const view = buildReport(data, "", t)!;
    assert.equal(view.rows.length, 8);
    assert.equal(view.groups[0].cells.rate.value, "0.00%");
    assert.equal(view.groups[1].cells.rate.value, "2.61%");
    assert.equal(view.summary.cells.rate.value, "2.05%");
    assert.equal(buildReport(data, "OPS", t)?.summary.cells.rate.value, "0.00%");
});

test("rounds turnover to two decimals using the unrounded average", () => {
    const columns = [branch("OPS", 29, 4, 1), branch("New", 0, 5, 0)];
    const { groups } = buildReport({ ...report, columns }, "", t)!;
    assert.equal(groups[0].cells.average.value, 30.5);
    assert.equal(groups[0].cells.rate.value, "3.28%");
    assert.equal(groups[1].cells.rate.value, "0.00%");
});

test("the same selection follows changed employee data, including an open dialog", () => {
    const selection = { groupId: "A", metric: "closing" } as const;
    for (const [closing, expected] of [[32, "0.00%"], [27, "10.53%"], [30, "0.00%"]] as const) {
        const column = branch("A", 30, Math.max(0, closing - 30), Math.max(0, 30 - closing));
        const view = buildReport({ ...report, columns: [column] }, "A", t)!;
        assert.equal(view.summary.cells.rate.value, expected);
        assert.equal(getDetails(view, selection)?.entries.length, closing);
    }
});
