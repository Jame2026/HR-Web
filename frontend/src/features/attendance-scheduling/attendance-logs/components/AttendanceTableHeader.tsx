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
  const { columns, hiddenColumns } = useStatusPreferences();
  const show = (name: ColumnName) => !hiddenColumns?.includes(name);
  function heading(name: ColumnName) {
    const value = columns?.[name];
    return (
      <span
        className={value ? "inline-block max-w-full truncate align-middle dark:text-foreground max-sm:max-w-[16vw]" : "truncate dark:text-foreground"}
        style={columnStyle(value)}
        title={value?.label ?? $ui(name)}
      >
        {value?.label ?? $ui(name)}
      </span>
    );
  }

  return (
    <thead className="[&_th]:bg-muted">
      <tr className="border-b border-border bg-muted text-xs font-bold text-muted-foreground">
        {show("No.") && <th className="w-12 py-3 px-3 text-center font-bold text-foreground sm:w-[4.5%] sm:py-2.5 sm:px-3">{heading("No.")}</th>}
        {show("Date") && <th
          onClick={() => onSort?.("date")}
          className="w-[104px] py-3 px-2 text-left font-bold text-foreground whitespace-nowrap cursor-pointer select-none hover:text-primary dark:hover:text-sky-400 sm:w-[8.5%] sm:py-2.5 sm:px-2"
          title={$ui("Click to sort by date")}
        >
          <span className="inline-flex max-w-full items-center gap-1">{heading("Date")}{sortField === "date" ? (
              <i className={sortOrder === "asc" ? "ri-arrow-up-line text-xs text-primary dark:text-sky-400 font-bold shrink-0" : "ri-arrow-down-line text-xs text-primary dark:text-sky-400 font-bold shrink-0"} />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground shrink-0" />
            )}
          </span>
        </th>}
        <th
          onClick={() => onSort?.("employee")}
          className="min-w-0 py-3 px-2 text-left font-bold text-foreground whitespace-nowrap cursor-pointer select-none hover:text-primary dark:hover:text-sky-400 sm:w-[16%] sm:py-2.5 sm:px-2"
          title={$ui("Click to sort by employee")}
        >
          <span className="inline-flex max-w-full items-center gap-1">{heading("Employee")}{sortField === "employee" ? (
              <i className={sortOrder === "asc" ? "ri-arrow-up-line text-xs text-primary dark:text-sky-400 font-bold shrink-0" : "ri-arrow-down-line text-xs text-primary dark:text-sky-400 font-bold shrink-0"} />
            ) : (
              <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground shrink-0" />
            )}
          </span>
        </th>
        {show("Position") && <th className="hidden py-2.5 px-2 text-left font-bold text-foreground whitespace-nowrap sm:table-cell sm:w-[10.5%]">
          <span className="inline-flex max-w-full items-center gap-1">{heading("Position")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground shrink-0" />
          </span>
        </th>}
        {show("Division") && <th className="hidden py-2.5 px-2 text-left font-bold text-foreground whitespace-nowrap sm:table-cell sm:w-[8.5%]">
          <span className="inline-flex max-w-full items-center gap-1">{heading("Division")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground shrink-0" />
          </span>
        </th>}
        {show("Department") && <th className="hidden py-2.5 px-2 text-left font-bold text-foreground whitespace-nowrap sm:table-cell sm:w-[12.5%]">
          <span className="inline-flex max-w-full items-center gap-1">{heading("Department")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground shrink-0" />
          </span>
        </th>}
        {show("Schedules") && <th className="hidden py-2.5 pl-2 pr-0.5 text-left font-bold text-foreground whitespace-nowrap sm:table-cell sm:w-[13.5%]">
          <span className="inline-flex max-w-full items-center gap-1">{heading("Schedules")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground shrink-0" />
          </span>
        </th>}
        {show("Clock In-Out") && <th className="hidden py-2.5 px-0.5 text-left font-bold text-foreground whitespace-nowrap sm:table-cell sm:w-[9%]">
          <span className="inline-flex max-w-full items-center gap-1">{heading("Clock In-Out")}<i className="ri-arrow-up-down-line text-[10px] text-muted-foreground shrink-0" />
          </span>
        </th>}
        {show("Status") && <th className="hidden py-2.5 pl-0.5 pr-2 text-left font-bold text-foreground whitespace-nowrap sm:table-cell sm:w-[13.5%]">{heading("Status")}</th>}
        <th className="w-[84px] py-3 px-1.5 text-center font-bold text-foreground sm:w-[4%] sm:py-2.5 sm:px-1">
          <span className="sr-only">{$ui("Check In")} / {$ui("Check Out")}</span>
        </th>
      </tr>
    </thead>
  );
}
