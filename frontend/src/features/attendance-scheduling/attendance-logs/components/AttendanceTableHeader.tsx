import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface AttendanceTableHeaderProps {
  allSelected?: boolean;
  onToggleSelectAll?: () => void;
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

export function AttendanceTableHeader({
  allSelected = false,
  onToggleSelectAll,
  sortField = "date",
  sortOrder = "asc",
  onSort,
}: AttendanceTableHeaderProps) {
  const $ui = useAppUiText();
  return (
    <thead>
      <tr className="border-b border-border bg-muted text-xs font-bold text-muted-foreground">
        <th className="hidden py-2.5 px-3 w-10 text-center sm:table-cell">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={onToggleSelectAll}
            className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
          />
        </th>
        <th className="w-10 py-3 px-2 text-left font-bold text-foreground sm:w-12 sm:py-2.5 sm:px-2.5">{$ui("No.")}</th>
        <th
          onClick={() => onSort?.("date")}
          className="w-[104px] py-3 px-2 text-left font-bold text-foreground whitespace-nowrap cursor-pointer select-none hover:text-primary dark:hover:text-sky-400 transition-colors sm:w-[105px] sm:py-2.5 sm:px-3"
          title={$ui("Click to sort by date")}
        >
          <span className="inline-flex items-center gap-1">{$ui("Date")}{sortField === "date" ? (
              <i className={sortOrder === "asc" ? "ri-arrow-up-line text-xs text-primary dark:text-sky-400 font-bold" : "ri-arrow-down-line text-xs text-primary dark:text-sky-400 font-bold"} />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
            )}
          </span>
        </th>
        <th
          onClick={() => onSort?.("employee")}
          className="min-w-0 py-3 px-2 text-left font-bold text-foreground whitespace-nowrap cursor-pointer select-none hover:text-primary dark:hover:text-sky-400 transition-colors sm:min-w-[170px] sm:py-2.5 sm:px-3"
          title={$ui("Click to sort by employee")}
        >
          <span className="inline-flex items-center gap-1">{$ui("Employee")}{sortField === "employee" ? (
              <i className={sortOrder === "asc" ? "ri-arrow-up-line text-xs text-primary dark:text-sky-400 font-bold" : "ri-arrow-down-line text-xs text-primary dark:text-sky-400 font-bold"} />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
            )}
          </span>
        </th>
        <th className="hidden py-2.5 px-3 min-w-[120px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{$ui("Position")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden py-2.5 px-3 min-w-[110px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{$ui("Division")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden py-2.5 px-3 min-w-[140px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{$ui("Department")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden py-2.5 px-3 min-w-[180px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{$ui("Schedules")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden py-2.5 px-3 min-w-[150px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">
          <span className="inline-flex items-center gap-1">{$ui("Clock In-Out")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="hidden py-2.5 px-3 min-w-[100px] text-left font-bold text-foreground whitespace-nowrap sm:table-cell">{$ui("Status")}</th>
        <th className="w-[84px] py-3 px-1.5 text-center font-bold text-foreground sm:w-16 sm:py-2.5 sm:px-3">
          <span className="sr-only">{$ui("Check In")} / {$ui("Check Out")}</span>
        </th>
      </tr>
    </thead>
  );
}
