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
        <th className="py-2.5 px-3 w-10 text-center">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={onToggleSelectAll}
            className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
          />
        </th>
        <th className="py-2.5 px-2.5 w-12 text-left font-bold text-foreground">{$ui("No.")}</th>
        <th
          onClick={() => onSort?.("date")}
          className="py-2.5 px-3 w-[105px] text-left font-bold text-foreground whitespace-nowrap cursor-pointer select-none hover:text-primary dark:hover:text-sky-400 transition-colors"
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
          className="py-2.5 px-3 min-w-[170px] text-left font-bold text-foreground whitespace-nowrap cursor-pointer select-none hover:text-primary dark:hover:text-sky-400 transition-colors"
          title={$ui("Click to sort by employee")}
        >
          <span className="inline-flex items-center gap-1">{$ui("Employee")}{sortField === "employee" ? (
              <i className={sortOrder === "asc" ? "ri-arrow-up-line text-xs text-primary dark:text-sky-400 font-bold" : "ri-arrow-down-line text-xs text-primary dark:text-sky-400 font-bold"} />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
            )}
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[120px] text-left font-bold text-foreground whitespace-nowrap">
          <span className="inline-flex items-center gap-1">{$ui("Position")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[110px] text-left font-bold text-foreground whitespace-nowrap">
          <span className="inline-flex items-center gap-1">{$ui("Division")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[140px] text-left font-bold text-foreground whitespace-nowrap">
          <span className="inline-flex items-center gap-1">{$ui("Department")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[180px] text-left font-bold text-foreground whitespace-nowrap">
          <span className="inline-flex items-center gap-1">{$ui("Schedules")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[150px] text-left font-bold text-foreground whitespace-nowrap">
          <span className="inline-flex items-center gap-1">{$ui("Clock In-Out")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
          </span>
        </th>
        <th className="py-2.5 px-3 min-w-[100px] text-left font-bold text-foreground whitespace-nowrap">{$ui("Status")}</th>
        <th className="py-2.5 px-3 w-16 text-center font-bold text-foreground"></th>
      </tr>
    </thead>
  );
}
