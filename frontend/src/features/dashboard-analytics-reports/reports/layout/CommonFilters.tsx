/** The Period, Branch, Department and Employee filters every attendance report shares. */
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useBranchScope } from "@/context/BranchContext";
import { FilterField, filterControlClass } from "./ReportLayout";
import { businessToday, periodRange, PERIODS, type Period } from "./reportPeriod";
import type { useReportParams } from "./useReportQuery";

export interface FilterOptions { branches: { id: string; name: string }[]; departments: string[] }
type ReportParams = ReturnType<typeof useReportParams>;

export function useCommonFilters({ params }: ReportParams, defaultPeriod: Period = "month", wholePeriod = false) {
  const { targetBranch } = useBranchScope();
  const range = periodRange(params.get("period") ?? defaultPeriod, businessToday(), params.get("from"), params.get("to"), wholePeriod);
  // "all" is an explicit choice; without one the top bar's branch applies.
  const branch = params.get("branch") ?? targetBranch ?? "all";
  const department = params.get("department") ?? "";
  const employee = params.get("employee") ?? "";
  const query = new URLSearchParams({ from: range.from, to: range.to, page: String(Math.max(1, Number(params.get("page")) || 1)) });
  if (branch !== "all") query.set("branchId", branch);
  if (department) query.set("department", department);
  if (employee.trim()) query.set("search", employee.trim());
  const filtered = Boolean(department || employee || params.get("branch") || params.get("period"));
  return { range, branch, department, employee, query, filtered };
}

/** The filter values in words, for printed and exported copies. */
export function describeFilters(filters: ReturnType<typeof useCommonFilters>, options: FilterOptions | undefined, text: (value: string) => string) {
  const lines = [`${text("Period")}: ${filters.range.from} – ${filters.range.to}`];
  const branch = options?.branches.find((item) => item.id === filters.branch)?.name;
  lines.push(`${text("Branch")}: ${branch ?? text("All branches")}`);
  if (filters.department) lines.push(`${text("Department")}: ${filters.department}`);
  if (filters.employee) lines.push(`${text("Employee")}: ${filters.employee}`);
  return lines;
}

interface Props {
  report: ReportParams;
  filters: ReturnType<typeof useCommonFilters>;
  options?: FilterOptions;
  /** Report-specific filters, placed before Employee. */
  children?: React.ReactNode;
}

export function CommonFilters({ report, filters, options, children }: Readonly<Props>) {
  const $ui = useAppUiText();
  const { range, branch, department, employee } = filters;
  return (
    <>
      <FilterField label={$ui("Period")}>
        <select className={filterControlClass} value={range.period}
          onChange={(event) => report.update({ period: event.target.value, from: range.from, to: range.to })}>
          {PERIODS.map(([value, label]) => <option key={value} value={value}>{$ui(label)}</option>)}
        </select>
        <span className="mt-1 block text-xs font-normal text-muted-foreground">{range.from} – {range.to}</span>
      </FilterField>
      {range.period === "custom" && (["from", "to"] as const).map((field) => (
        <FilterField key={field} label={$ui(field === "from" ? "From" : "To")}>
          <input type="date" className={filterControlClass} value={range[field]}
            onChange={(event) => report.update({ period: "custom", from: range.from, to: range.to, [field]: event.target.value })} />
        </FilterField>
      ))}
      <FilterField label={$ui("Branch")}>
        <select className={filterControlClass} value={branch} onChange={(event) => report.update({ branch: event.target.value })}>
          {(options?.branches.length ?? 0) > 1 && <option value="all">{$ui("All branches")}</option>}
          {options?.branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </FilterField>
      <FilterField label={$ui("Department")}>
        <select className={filterControlClass} value={department} onChange={(event) => report.update({ department: event.target.value })}>
          <option value="">{$ui("All departments")}</option>
          {options?.departments.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </FilterField>
      {children}
      <FilterField label={$ui("Employee")}>
        <input className={filterControlClass} value={employee} placeholder={$ui("Name or ID")}
          onChange={(event) => report.update({ employee: event.target.value }, true)} />
      </FilterField>
    </>
  );
}
