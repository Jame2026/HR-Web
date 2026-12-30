import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { FilterField, filterControlClass, ReportLayout, type ReportColumn } from "./ReportLayout";
import { CommonFilters, describeFilters, useCommonFilters, type FilterOptions } from "./CommonFilters";
import { useReportData, useReportParams } from "./useReportQuery";
import { useReportExport } from "./useReportExport";
import { ViewSwitch } from "./ViewSwitch";

interface Person {
  id: string; employee_id: string; employee: string; kh_name: string | null;
  division: string | null; department: string | null; position: string | null;
}
interface Row extends Person {
  date: string; clock_in: string | null; clock_out: string | null; hours: number;
  in_source: string | null; in_by: string | null; in_at: string | null;
  out_source: string | null; out_by: string | null; out_at: string | null;
  edited: boolean; state: string; late_minutes: number; missing_checkout: boolean; leave_days: number;
  days: number; ontime: number; late: number; absent: number; leave: number;
}
interface Records {
  rows: Row[];
  total: number;
  pageSize: number;
  cards: { ontime: number; late: number; absent: number; leave: number };
  options: FilterOptions;
}

const SOURCES: Record<string, string> = {
  self: "Self check-in", manual: "Manual", device: "Device", time_request: "Time request", auto: "Auto check-out", none: "Not recorded",
};
const STATUSES: Record<string, [string, string]> = {
  ontime: ["On time", "bg-emerald-50 text-emerald-700"],
  late: ["Late", "bg-amber-50 text-amber-800"],
  absent: ["Absent", "bg-red-50 text-red-700"],
  leave: ["Leave", "bg-blue-50 text-blue-700"],
  missing: ["Missing check-out", "bg-amber-50 text-amber-800"],
  not_started: ["Not started yet", "bg-gray-100 text-gray-600"],
  extra: ["Extra day", "bg-indigo-50 text-indigo-700"],
  no_schedule: ["No schedule", "bg-gray-100 text-gray-600"],
};
const BADGE = "inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold";
const HAS_RECORDER = new Set(["manual", "time_request"]);

const clock = (time: string | null) => time?.slice(0, 5) ?? null;
const who = (by: string | null, at: string | null) =>
  [by, at && new Date(at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh", dateStyle: "medium", timeStyle: "short" })].filter(Boolean).join(" · ");

/** The distinct sources of a row's check-in and check-out, or null when it has no times. */
function sourcesOf(row: Row) {
  const found = [
    row.clock_in ? { source: row.in_source ?? "none", by: who(row.in_by, row.in_at) } : null,
    row.clock_out ? { source: row.out_source ?? "none", by: who(row.out_by, row.out_at) } : null,
  ].filter((item) => item !== null);
  return found.filter((item, index) => found.findIndex((other) => other.source === item.source) === index);
}

export function AttendanceRecordsReport() {
  const $ui = useAppUiText();
  const report = useReportParams();
  const { params, update, clear } = report;
  const filters = useCommonFilters(report, "today");
  const view = params.get("view") === "employee" ? "employee" : "day";
  const source = params.get("source") ?? "";
  const status = params.get("status") ?? "";
  const person = params.get("person") ?? "";
  const sort = params.get("sort") ?? (view === "day" ? "date" : "employee");
  const direction = (params.get("direction") ?? (sort === "date" ? "desc" : "asc")) === "desc" ? "desc" : "asc";
  const { query } = filters;
  for (const [key, value] of Object.entries({ view, sort, direction, source, status, person })) if (value) query.set(key, value);
  const url = `/analytics/reports/attendance-records?${query.toString()}`;
  const result = useReportData<Records>(url);
  const options = (result.data ?? result.previous)?.options;

  const statusText = (row: Row) => {
    const label = $ui(STATUSES[row.state]?.[0] ?? row.state);
    return row.state === "late" ? `${label} ${row.late_minutes} ${$ui("min")}` : label;
  };
  const badges = (row: Row) => (
    <span className="flex flex-wrap items-center gap-1">
      <span className={`${BADGE} ${STATUSES[row.state]?.[1] ?? ""}`}>{statusText(row)}</span>
      {row.missing_checkout && <span className={`${BADGE} ${STATUSES.missing[1]}`}>{$ui("Missing check-out")}</span>}
      {row.leave_days > 0 && row.state !== "leave" && <span className={`${BADGE} ${STATUSES.leave[1]}`}>½ {$ui("Leave")}</span>}
      {row.edited && <span className={`${BADGE} border border-gray-300 text-gray-600`}>{$ui("Edited")}</span>}
    </span>
  );
  const sourceCell = (row: Row) => {
    const sources = sourcesOf(row);
    if (!sources.length) return "–";
    return sources.map((item) => (
      <span key={item.source} className="mb-1 block">
        <span className={`${BADGE} bg-gray-100 text-gray-700`}>{$ui(SOURCES[item.source] ?? item.source)}</span>
        {HAS_RECORDER.has(item.source) && item.by && <span className="block text-xs text-muted-foreground">{item.by}</span>}
      </span>
    ));
  };
  const nameText = (row: Person) => [row.employee, row.kh_name].filter(Boolean).join(" ");
  const showDays = () => update({ view: "day", sort: "", direction: "" });
  const nameCell = (row: Person) => {
    const name = (
      <>
        <span className="block font-semibold">{row.employee}</span>
        {row.kh_name && <span className="block text-xs text-muted-foreground">{row.kh_name}</span>}
      </>
    );
    if (view === "day") return name;
    return (
      <button type="button" className="text-left text-primary hover:underline"
        onClick={() => update({ view: "day", person: row.employee_id, sort: "", direction: "" })}>{name}</button>
    );
  };

  const identity: ReportColumn<Row>[] = [
    { key: "employee", label: "Employee", render: nameCell, value: nameText },
    { key: "division", label: "Division", render: (row) => row.division || "–", value: (row) => row.division },
    { key: "department", label: "Department", render: (row) => row.department || "–", value: (row) => row.department },
    { key: "position", label: "Position", render: (row) => row.position || "–", value: (row) => row.position },
  ];
  const number = (key: keyof Row, label: string): ReportColumn<Row> =>
    ({ key, label, numeric: true, render: (row) => String(row[key]), value: (row) => Number(row[key]) });
  const hours: ReportColumn<Row> = {
    key: "hours", label: "Hours", numeric: true,
    render: (row) => (row.clock_in === null && view === "day" ? "–" : row.hours.toFixed(1)),
    value: (row) => (row.clock_in === null && view === "day" ? null : Math.round(row.hours * 10) / 10),
  };
  const columns: ReportColumn<Row>[] = view === "day"
    ? [
        { key: "date", label: "Date", render: (row) => row.date, value: (row) => ({ date: row.date }) },
        ...identity,
        { key: "clock_in", label: "Check in", numeric: true, render: (row) => clock(row.clock_in) ?? "–", value: (row) => clock(row.clock_in) },
        { key: "clock_out", label: "Check out", numeric: true, render: (row) => clock(row.clock_out) ?? "–", value: (row) => clock(row.clock_out) },
        { key: "source", label: "Source", render: sourceCell,
          value: (row) => sourcesOf(row).map((item) => [$ui(SOURCES[item.source] ?? item.source), HAS_RECORDER.has(item.source) ? item.by : ""].filter(Boolean).join(" ")).join(", ") || null },
        hours,
        { key: "status", label: "Status", render: badges,
          value: (row) => [statusText(row), row.missing_checkout ? $ui("Missing check-out") : "", row.edited ? $ui("Edited") : ""].filter(Boolean).join(", ") },
      ]
    : [
        ...identity,
        number("days", "Days"), number("ontime", "On time"), number("late", "Late"), number("late_minutes", "Late minutes"),
        number("absent", "Absent"), number("leave", "Leave"), hours,
      ];

  const exports = useReportExport({
    url, slug: "attendance-records", title: "Attendance Records", columns,
    filters: () => [
      ...describeFilters(filters, options, (value) => $ui(value)),
      ...(source ? [`${$ui("Source")}: ${$ui(SOURCES[source] ?? source)}`] : []),
      ...(status ? [`${$ui("Status")}: ${$ui(STATUSES[status]?.[0] ?? status)}`] : []),
      ...(person && result.data?.rows[0] ? [`${$ui("Employee")}: ${result.data.rows[0].employee}`] : []),
    ],
  });
  const cards = result.data?.cards;
  const select = (key: "source" | "status", label: string, value: string, all: string, entries: [string, string][]) => (
    <FilterField label={$ui(label)}>
      <select className={filterControlClass} value={value} onChange={(event) => update({ [key]: event.target.value })}>
        <option value="">{$ui(all)}</option>
        {entries.map(([option, text]) => <option key={option} value={option}>{$ui(text)}</option>)}
      </select>
    </FilterField>
  );

  return (
    <ReportLayout
      title="Attendance Records"
      description="Daily check-in / check-out logs, hours worked, tardiness and absences"
      onClear={clear}
      filtered={filters.filtered || Boolean(source || status || person)}
      loading={result.loading}
      error={result.error}
      onRetry={result.retry}
      {...exports}
      footnote="Hours = check-out − check-in, without the shift's unpaid break. A missing check-out adds no hours. A half day counts as 0.5."
      cards={[
        { label: "On time", value: cards?.ontime ?? "–", tone: "text-emerald-700" },
        { label: "Late", value: cards?.late ?? "–", tone: "text-amber-700" },
        { label: "Absent", value: cards?.absent ?? "–", tone: "text-red-700" },
        { label: "On leave", value: cards?.leave ?? "–", tone: "text-blue-700" },
      ]}
      filters={
        <CommonFilters report={report} filters={filters} options={options}>
          {select("source", "Source", source, "All sources", Object.entries(SOURCES))}
          {select("status", "Status", status, "All statuses", Object.entries(STATUSES).map(([key, [text]]) => [key, text]))}
        </CommonFilters>
      }
      toolbar={
        <div className="flex flex-wrap items-center gap-3">
          <ViewSwitch views={[["day", "By day"], ["employee", "By employee"]]} value={view}
            onChange={(next) => (next === "day" ? showDays() : update({ view: next, sort: "", direction: "", person: "" }))} />
          {person && (
            <button type="button" className="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm" onClick={() => update({ person: "" })}>
              {$ui("Employee")}: {result.data?.rows[0]?.employee ?? "…"} ✕
            </button>
          )}
        </div>
      }
      table={{
        columns, rows: result.data?.rows ?? [], rowKey: (row) => row.id, sort, direction,
        page: Number(query.get("page")), pageSize: result.data?.pageSize ?? 25, total: result.data?.total ?? 0,
        onSort: (key) => update({ sort: key, direction: sort === key && direction === "asc" ? "desc" : "asc" }),
        onPage: (next) => update({ page: String(next) }),
      }}
    />
  );
}
