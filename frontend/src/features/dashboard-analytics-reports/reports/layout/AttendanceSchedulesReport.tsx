import { Link } from "react-router-dom";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { FilterField, filterControlClass, ReportLayout, type ReportColumn } from "./ReportLayout";
import { CommonFilters, describeFilters, useCommonFilters, type FilterOptions } from "./CommonFilters";
import { useReportData, useReportParams } from "./useReportQuery";
import { useReportExport } from "./useReportExport";
import { ViewSwitch } from "./ViewSwitch";

interface Person { name: string; leavePending: boolean; overlap: boolean }
interface Cell { off: string | null; shifts?: { name: string; time: string; leavePending: boolean; overlap: boolean }[] }
interface Row {
  id: string;
  date: string; shift: string; branch: string; time: string;
  assigned: number; employees: Person[]; onLeave: Person[]; leavePending: boolean; overlap: boolean;
  employee: string; kh_name: string | null; division: string | null; department: string | null; position: string | null;
  cells: Record<string, Cell>; days: number; leave_days: number; hours: number;
}
interface Schedules {
  rows: Row[];
  total: number;
  pageSize: number;
  cards: { shifts: number; assigned: number; hours: number };
  shiftNames: string[];
  dayColumns: string[];
  options: FilterOptions;
}

const AMBER = "inline-block whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800";

export function AttendanceSchedulesReport() {
  const $ui = useAppUiText();
  const report = useReportParams();
  const { params, update, clear } = report;
  const filters = useCommonFilters(report, "week", true);
  const view = params.get("view") === "employee" ? "employee" : "shift";
  const shift = params.get("shift") ?? "";
  const sort = params.get("sort") ?? (view === "shift" ? "date" : "employee");
  const direction = params.get("direction") === "desc" ? "desc" : "asc";
  const { query } = filters;
  for (const [key, value] of Object.entries({ view, sort, direction, shift })) if (value) query.set(key, value);
  const url = `/analytics/reports/attendance-schedules?${query.toString()}`;
  const result = useReportData<Schedules>(url);
  const last = result.data ?? result.previous;

  const notes = (item: { leavePending: boolean; overlap: boolean }) => (
    <>
      {item.leavePending && <span className={`${AMBER} ml-1`}>{$ui("Leave pending")}</span>}
      {item.overlap && <span className={`${AMBER} ml-1`}>{$ui("Overlap")}</span>}
    </>
  );
  const people = (title: string, list: Person[]) => (
    <div className="min-w-52">
      <h3 className="text-xs font-semibold text-muted-foreground">{$ui(title)} ({list.length})</h3>
      {list.length
        ? <ul>{list.map((person, index) => <li key={`${person.name}-${index}`}>{person.name}{notes(person)}</li>)}</ul>
        : <p>{$ui("No one is assigned")}</p>}
    </div>
  );
  const cellText = (cell: Cell | undefined) => {
    if (cell?.shifts) return cell.shifts.map((item) => [item.name, item.time, item.leavePending ? $ui("Leave pending") : "", item.overlap ? $ui("Overlap") : ""].filter(Boolean).join(" ")).join(", ");
    return cell?.off ? $ui(cell.off) : "–";
  };
  const text = (key: keyof Row, label: string): ReportColumn<Row> =>
    ({ key, label, render: (row) => String(row[key] ?? "–"), value: (row) => (row[key] as string | null) ?? null });
  const number = (key: keyof Row, label: string): ReportColumn<Row> =>
    ({ key, label, numeric: true, render: (row) => String(row[key]), value: (row) => Number(row[key]) });
  const hours: ReportColumn<Row> = { key: "hours", label: "Hours", numeric: true, render: (row) => row.hours.toFixed(1), value: (row) => row.hours };
  const dayColumns = result.data?.dayColumns ?? [];

  const columns: ReportColumn<Row>[] = view === "shift"
    ? [
        { key: "date", label: "Date", render: (row) => row.date, value: (row) => ({ date: row.date }) },
        { key: "shift", label: "Shift", value: (row) => row.shift, render: (row) => <>{row.shift}{notes(row)}</> },
        text("branch", "Branch"),
        text("time", "Time"),
        { key: "assigned", label: "Assigned", numeric: true, render: (row) => row.assigned, value: (row) => row.assigned },
        hours,
      ]
    : [
        {
          key: "employee", label: "Employee", value: (row) => [row.employee, row.kh_name].filter(Boolean).join(" "),
          render: (row) => (
            <>
              <span className="block font-semibold">{row.employee}</span>
              {row.kh_name && <span className="block text-xs text-muted-foreground">{row.kh_name}</span>}
            </>
          ),
        },
        text("division", "Division"), text("department", "Department"), text("position", "Position"), text("shift", "Shift"),
        ...dayColumns.map((date): ReportColumn<Row> => ({
          key: date, label: date, value: (row) => cellText(row.cells[date]),
          render: (row) => <span className="whitespace-nowrap">{cellText(row.cells[date])}</span>,
        })),
        number("days", "Days"),
        ...(dayColumns.length ? [] : [number("leave_days", "Leave days")]),
        hours,
      ];

  const exports = useReportExport({
    url, slug: "attendance-schedules", title: "Attendance Schedules", columns,
    filters: () => [
      ...describeFilters(filters, last?.options, (value) => $ui(value)),
      ...(shift ? [`${$ui("Shift")}: ${shift}`] : []),
    ],
  });
  const cards = result.data?.cards;
  // Exports name the assigned people, which the screen shows when a row is opened.
  const exportColumns = view === "shift"
    ? [...columns, { key: "employees", label: "Employees assigned", render: () => null, value: (row: Row) => row.employees.map((person) => person.name).join(", ") }]
    : columns;
  const exportsWithPeople = useReportExport({
    url, slug: "attendance-schedules", title: "Attendance Schedules", columns: exportColumns,
    filters: () => [
      ...describeFilters(filters, last?.options, (value) => $ui(value)),
      ...(shift ? [`${$ui("Shift")}: ${shift}`] : []),
    ],
  });

  return (
    <ReportLayout
      title="Attendance Schedules"
      description="Shift rosters, employee allocations, and scheduled hours"
      onClear={clear}
      filtered={filters.filtered || Boolean(shift)}
      loading={result.loading}
      error={result.error}
      onRetry={result.retry}
      {...(view === "shift" ? exportsWithPeople : exports)}
      footnote="Coverage is not shown because shifts have no required number of employees. Hours = (shift length − unpaid break) × assigned employees."
      cards={[
        { label: "Shifts", value: cards?.shifts ?? "–" },
        { label: "Employees assigned", value: cards?.assigned ?? "–", tone: "text-indigo-700" },
        { label: "Scheduled hours", value: cards?.hours.toFixed(1) ?? "–" },
      ]}
      filters={
        <CommonFilters report={report} filters={filters} options={last?.options}>
          <FilterField label={$ui("Shift")}>
            <select className={filterControlClass} value={shift} onChange={(event) => update({ shift: event.target.value })}>
              <option value="">{$ui("All shifts")}</option>
              {last?.shiftNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </FilterField>
        </CommonFilters>
      }
      toolbar={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ViewSwitch views={[["shift", "By shift"], ["employee", "By employee"]]} value={view}
            onChange={(next) => update({ view: next, sort: "", direction: "" })} />
          <Link to="/shifts" className="text-sm font-medium text-primary hover:underline">{$ui("Open schedule page")} →</Link>
        </div>
      }
      table={{
        columns, rows: result.data?.rows ?? [], rowKey: (row) => row.id, sort, direction,
        page: Number(query.get("page")), pageSize: result.data?.pageSize ?? 25, total: result.data?.total ?? 0,
        onSort: (key) => update({ sort: key, direction: sort === key && direction === "asc" ? "desc" : "asc" }),
        onPage: (next) => update({ page: String(next) }),
        detail: view === "shift"
          ? (row) => <div className="flex flex-wrap gap-8">{people("Assigned", row.employees)}{people("On approved leave", row.onLeave)}</div>
          : undefined,
      }}
    />
  );
}
