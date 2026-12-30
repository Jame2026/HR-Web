import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { RateBadge, ReportLayout, type ReportColumn } from "./ReportLayout";
import { CommonFilters, describeFilters, useCommonFilters, type FilterOptions } from "./CommonFilters";
import { useReportData, useReportParams } from "./useReportQuery";
import { useReportExport } from "./useReportExport";

interface SummaryRow {
  id: string; code: string | null; employee: string; kh_name: string | null;
  division: string | null; department: string | null; position: string | null;
  present: number; late: number; absent: number; leave: number; hours: number;
  missing_checkouts: number; no_schedule: boolean;
  attendance: number | null; punctuality: number | null;
}
interface Summary {
  rows: SummaryRow[];
  total: number;
  pageSize: number;
  cards: { attendance: number | null; punctuality: number | null; absent: number; hours: number };
  options: FilterOptions;
}

const percent = (value?: number | null) => (value == null ? "–" : `${value}%`);

export function AttendanceSummaryReport() {
  const $ui = useAppUiText();
  const report = useReportParams();
  const { params, update, clear } = report;
  const filters = useCommonFilters(report);
  const sort = params.get("sort") ?? "employee";
  const direction = params.get("direction") === "desc" ? "desc" : "asc";
  filters.query.set("sort", sort);
  filters.query.set("direction", direction);
  const url = `/analytics/reports/attendance-summary?${filters.query.toString()}`;
  const result = useReportData<Summary>(url);
  const options = (result.data ?? result.previous)?.options;

  const name = (row: SummaryRow) => (
    <>
      <span className="block font-semibold">{row.employee}</span>
      {row.kh_name && <span className="block text-xs text-muted-foreground">{row.kh_name}</span>}
      {row.no_schedule && <span className="block text-xs text-amber-800">{$ui("No schedule")}</span>}
    </>
  );
  const columns: ReportColumn<SummaryRow>[] = [
    { key: "employee", label: "Employee", render: name, value: (row) => [row.employee, row.kh_name].filter(Boolean).join(" ") },
    { key: "division", label: "Division", render: (row) => row.division || "–", value: (row) => row.division },
    { key: "department", label: "Department", render: (row) => row.department || "–", value: (row) => row.department },
    { key: "position", label: "Position", render: (row) => row.position || "–", value: (row) => row.position },
    { key: "present", label: "Present", numeric: true, render: (row) => row.present, value: (row) => row.present },
    { key: "late", label: "Late", numeric: true, render: (row) => row.late, value: (row) => row.late },
    { key: "absent", label: "Absent", numeric: true, render: (row) => row.absent, value: (row) => row.absent },
    { key: "leave", label: "Leave", numeric: true, render: (row) => row.leave, value: (row) => row.leave },
    { key: "hours", label: "Hours", numeric: true, value: (row) => row.hours, render: (row) => (
      <>
        {row.hours.toFixed(1)}
        {row.missing_checkouts > 0 && (
          <span className="block text-xs text-amber-800">{$ui("Missing check-out")} ({row.missing_checkouts})</span>
        )}
      </>
    ) },
    { key: "attendance", label: "Attendance", numeric: true, render: (row) => <RateBadge value={row.attendance} />, value: (row) => percent(row.attendance) },
    { key: "punctuality", label: "Punctuality", numeric: true, render: (row) => <RateBadge value={row.punctuality} />, value: (row) => percent(row.punctuality) },
  ];

  const exports = useReportExport({
    url, slug: "attendance-summary", title: "Attendance Summary", columns,
    filters: () => describeFilters(filters, options, (value) => $ui(value)),
  });
  const cards = result.data?.cards;

  return (
    <ReportLayout
      title="Attendance Summary"
      description="Per-employee attendance rate, logged hours and punctuality scores"
      onClear={clear}
      filtered={filters.filtered}
      loading={result.loading}
      error={result.error}
      onRetry={result.retry}
      {...exports}
      footnote="Attendance = present days ÷ (work days − approved leave days). Punctuality = on-time days ÷ present days. A half day counts as 0.5."
      cards={[
        { label: "Attendance rate", value: percent(cards?.attendance), tone: "text-indigo-700" },
        { label: "Punctuality", value: percent(cards?.punctuality), tone: "text-emerald-700" },
        { label: "Absent days", value: cards?.absent ?? "–", tone: "text-red-700" },
        { label: "Hours worked", value: cards?.hours.toFixed(1) ?? "–" },
      ]}
      filters={<CommonFilters report={report} filters={filters} options={options} />}
      table={{
        columns, rows: result.data?.rows ?? [], rowKey: (row) => row.id, sort, direction,
        page: Number(filters.query.get("page")), pageSize: result.data?.pageSize ?? 25, total: result.data?.total ?? 0,
        onSort: (key) => update({ sort: key, direction: sort === key && direction === "asc" ? "desc" : "asc" }),
        onPage: (next) => update({ page: String(next) }),
      }}
    />
  );
}
