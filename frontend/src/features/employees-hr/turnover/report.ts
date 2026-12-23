// Keep display order and labels in sync across the table, calculations and exports.
export const metrics = [
    ["opening", "Total Beginning Active This month"],
    ["closing", "Total Ending Active This month"],
    ["joins", "Total New Join"],
    ["exits", "Total Exit"],
    ["incoming", "Total Transfer in"],
    ["outgoing", "Total Transfer out"],
    ["average", "Average Headcount"],
    ["rate", "Turnover Rate"],
] as const;

export type Metric = (typeof metrics)[number][0];
export type Entry = {
    name: string | null;
    date: string;
    exitType?: string;
    isNewJoin?: boolean;
    isTransferIn?: boolean;
    fromBranch?: string;
    toBranch?: string;
    profile?: {
        position?: string | null;
        department?: string | null;
        division?: string | null;
        site?: string | null;
        joinDate: string;
        pay?: {
            salary: string | null;
            currency?: string | null;
            allowance: string | null;
            amount: string | null;
        };
    };
};
type Column = { id: string; name: string; missing: number } & Record<CountKey, Entry[]>;
export type Report = { month: string; through: string; columns: Column[] };

export type Details = { metric: Metric; title: string; entries: Entry[] };
export type DetailSelection = { groupId: string; metric: Metric };
export type ShowDetails = (selection: DetailSelection) => void;
type CountKey = Exclude<Metric, "average" | "rate">;
export type Cell = { value: string | number; entries: Entry[] };

// Only effective exits count. Internal transfers affect the branch headcount only.
function turnoverRate(exits: number, average: number): Cell {
    const value = average === 0 ? "N/A" : ((100 * exits) / average).toFixed(2) + "%";
    return { value, entries: [] };
}

/** Count the same entries that open in the employee dialog. Transfers count events. */
function summarize(columns: Column[]): Record<Metric, Cell> {
    function count(key: CountKey) {
        const entries = columns.length === 1 ? columns[0][key] : columns.flatMap((column) => column[key]);
        return { value: entries.length, entries };
    }

    // Compute the overall percentage from combined counts before rounding.
    const opening = count("opening");
    const closing = count("closing");
    const exits = count("exits");
    const average = (opening.value + closing.value) / 2;

    return {
        opening,
        closing,
        exits,
        joins: count("joins"),
        incoming: count("incoming"),
        outgoing: count("outgoing"),
        average: { value: average, entries: [] },
        rate: turnoverRate(exits.value, average),
    };
}

/** The report always covers the whole calendar month. */
function monthPeriod(month: string) {
    const [year, number] = month.split("-");
    const lastDay = new Date(Number(year), Number(number), 0).getDate();
    const suffix = "/" + number + "/" + year;
    return "01" + suffix + " – " + lastDay + suffix;
}

/** A single visible branch serves as its own summary. Never duplicate its column. */
export function buildReport(report: Report, branchId: string, t: (key: string) => string) {
    const selected = report.columns.filter((column) => !branchId || column.id === branchId);
    if (!selected.length) return null;

    const groups = selected.map((column) => ({
        id: column.id,
        name: t(column.name),
        cells: summarize([column]),
    }));
    let summary = groups[0];
    if (groups.length > 1) {
        summary = { id: "total", name: t("Total All Staff"), cells: summarize(selected) };
        groups.push(summary);
    }

    const rows = metrics.map(([key, label]) => ({
        key,
        label: t(label),
        cells: groups.map((group) => group.cells[key]),
    }));
    return {
        month: report.month,
        period: monthPeriod(report.month),
        missing: selected.reduce((sum, column) => sum + column.missing, 0),
        groups,
        rows,
        summary,
    };
}

export type ReportView = NonNullable<ReturnType<typeof buildReport>>;

// Store only the selected coordinates so an open dialog follows the latest report.
export function getDetails(view: ReportView, selection: DetailSelection): Details | undefined {
    const group = view.groups.find(group => group.id === selection.groupId);
    const row = view.rows.find(row => row.key === selection.metric);
    if (!group || !row) return undefined;
    return { metric: row.key, title: row.label + " · " + group.name, entries: group.cells[row.key].entries };
}
