import { columnStyle, type ColumnName } from "./recordAppearance";
import { useStatusPreferences } from "./attendanceStatusPreferences";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface AttendanceTableHeaderProps {
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

export function AttendanceTableHeader({
  sortField = "date",
  sortOrder = "asc",
  onSort,
}: Readonly<AttendanceTableHeaderProps>) {
  const $ui = useAppUiText();
  const { columns } = useStatusPreferences();
  function heading(name: ColumnName) {
    const value = columns?.[name];
    return (
      <span
        className={value ? "inline-block max-w-[14rem] truncate align-middle dark:text-foreground max-sm:max-w-[16vw]" : "dark:text-foreground"}
        style={columnStyle(value)}
        title={value?.label}
      >
        {value?.label ?? $ui(name)}
      </span>
    );
  }

  return (
    <thead className="[&_th]:bg-muted">
      <tr className="border-b border-border bg-muted text-xs font-bold text-muted-foreground">
        <th className="w-10 py-3 px-2 text-left font-bold text-foreground sm:w-12 sm:py-2.5 sm:px-2.5">{heading("No.")}</th>
        <th
          onClick={() => onSort?.("date")}
          className="w-[104px] py-3 px-2 text-left font-bold text-foreground whitespace-nowrap cursor-pointer select-none hover:text-primary dark:hover:text-sky-400 sm:w-[105px] sm:py-2.5 sm:px-3"
          title={$ui("Click to sort by date")}
        >
          <span className="inline-flex items-center gap-1">{heading("Date")}{sortField === "date" ? (
              <i className={sortOrder === "asc" ? "ri-arrow-up-line text-xs text-primary dark:text-sky-400 font-bold" : "ri-arrow-down-line text-xs text-primary dark:text-sky-400 font-bold"} />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
            )}
          </span>
        </th>
        <th
          onClick={() => onSort?.("employee")}
          className="min-w-0 py-3 px-2 text-left font-bold text-foreground whitespace-nowrap cursor-pointer select-none hover:text-primary dark:hover:text-sky-400 sm:min-w-[170px] sm:py-2.5 sm:px-3"
          title={$ui("Click to sort by employee")}
        >
          <span className="inline-flex items-center gap-1">{heading("Employee")}{sortField === "employee" ? (
              <i className={sortOrder === "asc" ? "ri-arrow-up-line text-xs text-primary dark:text-sky-400 font-bold" : "ri-arrow-down-line text-xs text-primary dark:text-sky-400 font-bold"} />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
            )}
          </span>
        </th>
        <th className="hidden py-2.5 px-3 min-w-[120px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{heading("Position")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden w-px py-2.5 px-3 min-w-[110px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{heading("Division")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden py-2.5 px-3 min-w-[140px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{heading("Department")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden py-2.5 px-3 min-w-[180px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{heading("Schedules")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden w-px py-2.5 pl-2 pr-0 min-w-[100px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{heading("Clock In-Out")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden w-px py-2.5 pl-1 pr-3 min-w-[100px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">{heading("Status")}</th>
        <th className="w-[84px] py-3 px-1.5 text-center font-bold text-foreground sm:w-px sm:py-2.5 sm:pl-0 sm:pr-3">
          <span className="sr-only">{$ui("Check In")} / {$ui("Check Out")}</span>
        </th>
      </tr>
    </thead>
  );
}
