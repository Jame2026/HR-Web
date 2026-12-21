import { useMatrixColumns } from "./useMatrixColumns";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, memo } from "react";
import { ScheduleMatrixRow } from "./ScheduleMatrixRow";
import type { EmployeeRosterRow, DayColumn, MatrixViewMode } from "./types";

interface ScheduleMatrixTableProps {
  loading: boolean;
  dayColumns: DayColumn[];
  scheduledEmployees: EmployeeRosterRow[];
  selectedIds: Set<string>;
  matrixViewMode?: MatrixViewMode;
  toggleSelectAll: () => void;
  toggleSelectOne: (id: string) => void;
  onCellClick: (data: any) => void;
  onCellHover: (data: { empId: string; dateString: string; text: string; x: number; y: number; bottom?: number } | null) => void;
}

const FOOTER_LEGEND = [
  { label: "Present", dot: "bg-primary" },
  { label: "OFF", dot: "bg-[#1E293B]" },
  { label: "Leave", dot: "bg-amber-400" },
  { label: "Deficit", dot: "bg-emerald-500" },
];

const HEAD = "bg-[#1B2A57] text-white border-b border-[#243566]";

function dayTextColor(today: boolean, holiday: boolean, fallback: string) {
  if (today) return "text-amber-300";
  return holiday ? "text-orange-300" : fallback;
}

export const ScheduleMatrixTable = memo(function ScheduleMatrixTable({
  loading,
  dayColumns,
  scheduledEmployees,
  selectedIds,
  matrixViewMode = "timesheet",
  toggleSelectAll,
  toggleSelectOne,
  onCellClick,
  onCellHover,
}: ScheduleMatrixTableProps) {
  const { matrixColumn, headingText } = useMatrixColumns();
  const $ui = useAppUiText();
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(scheduledEmployees.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEmployees = scheduledEmployees.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstShown = (safePage - 1) * pageSize + 1;
  const lastShown = Math.min(safePage * pageSize, scheduledEmployees.length);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      {loading && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/70 backdrop-blur-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <i className="ri-loader-4-line animate-spin text-base" aria-hidden="true" />
            {$ui("Loading schedule matrix...")}
          </div>
        </div>
      )}

      <div className="relative max-h-[72vh] select-none overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-0 text-left text-xs">
          <thead className="sticky top-0 z-20 [&_th[data-column-color]]:[color-scheme:dark]">
            <tr>
              <th className={`sticky left-0 z-30 w-[40px] min-w-[40px] max-w-[40px] px-2.5 py-2.5 text-center ${HEAD}`}>
                <input
                  type="checkbox"
                  checked={selectedIds.size > 0 && selectedIds.size === scheduledEmployees.length}
                  onChange={toggleSelectAll}
                  aria-label={$ui("Select all employees")}
                  className="cursor-pointer rounded border-white/40 bg-transparent"
                />
              </th>
              <th {...matrixColumn("No.")} className={`sticky z-30 w-[48px] min-w-[48px] max-w-[48px] px-2 py-2.5 text-center text-[11px] font-semibold text-blue-100 ${HEAD}`}>
                {headingText("No.")}
              </th>
              <th {...matrixColumn("Employee")} className={`sticky z-30 w-[210px] min-w-[210px] max-w-[210px] px-3.5 py-2.5 text-[11px] font-semibold text-white ${HEAD}`}>
                {headingText("Employee")}
              </th>
              <th {...matrixColumn("Position")} className={`sticky z-30 w-[170px] min-w-[170px] max-w-[170px] px-3 py-2.5 text-[11px] font-semibold text-white shadow-[4px_0_8px_-2px_rgba(0,0,0,0.18)] ${HEAD}`}>
                {headingText("Position")}
              </th>
              {matrixViewMode === "timesheet" && (
                <th
                  {...matrixColumn("HRS")}
                  className={`sticky z-30 w-[28px] min-w-[28px] max-w-[28px] p-0 text-center text-[8.5px] font-bold text-blue-200 ${HEAD}`}
                  title={$ui("S: Scheduled / C: Clocked / L: Deficit")}
                >
                  {headingText("HRS")}
                </th>
              )}
              {dayColumns.map((col) => {
                const todayStr = new Date().toISOString().slice(0, 10);
                const isToday = col.dateString === todayStr;
                return (
                  <th
                    key={col.dayNumber}
                    className={`w-[66px] min-w-[66px] max-w-[66px] px-1 py-1.5 text-center ${HEAD}`}
                    title={isToday ? $ui("Today - {{value0}}, Day {{value1}}", { value0: col.dayName, value1: col.dayNumber }) : col.holidayName || $ui("{{value0}}, Day {{value1}}", { value0: col.dayName, value1: col.dayNumber })}
                  >
                    <div className={`text-[12px] font-bold leading-tight ${dayTextColor(isToday, col.isHoliday, "text-white")}`}>
                      {col.dayNumber}
                    </div>
                    <div className={`mt-0.5 text-[10px] font-semibold uppercase leading-tight tracking-wider ${dayTextColor(isToday, col.isHoliday, "text-blue-200")}`}>
                      {col.dayName}
                    </div>
                  </th>
                );
              })}
              {matrixViewMode === "timesheet" && (
                <>
                  <th {...matrixColumn("Work Schedule(Hour)")} className={`w-[82px] min-w-[82px] px-1 py-1.5 text-center text-[10.5px] font-semibold leading-tight text-white ${HEAD}`}>
                    {headingText("Work Schedule(Hour)")}
                  </th>
                  <th {...matrixColumn("On Duty Hour")} className={`w-[84px] min-w-[84px] px-1 py-1.5 text-center text-[10.5px] font-semibold leading-tight text-white ${HEAD}`}>
                    {headingText("On Duty Hour")}
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="bg-card">
            {scheduledEmployees.length === 0 ? (
              <tr>
                <td
                  colSpan={4 + dayColumns.length + (matrixViewMode === "timesheet" ? 3 : 0)}
                  className="border-b border-border py-12 text-center text-muted-foreground"
                >
                  {$ui("No employees match your search or filter.")}
                </td>
              </tr>
            ) : (
              paginatedEmployees.map((emp, idx) => (
                <ScheduleMatrixRow
                  key={emp.id}
                  emp={emp}
                  index={(safePage - 1) * pageSize + idx}
                  isSelected={selectedIds.has(emp.id)}
                  dayColumns={dayColumns}
                  matrixViewMode={matrixViewMode}
                  onToggleSelect={toggleSelectOne}
                  onCellClick={onCellClick}
                  onCellHover={onCellHover}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {scheduledEmployees.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-border bg-card px-4 py-3 text-xs select-none sm:flex-row sm:items-center sm:justify-between">
          {/* Status legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {FOOTER_LEGEND.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <span aria-hidden="true" className={`size-2 rounded-full ${item.dot}`} />
                {$ui(item.label)}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <span className="text-[11px] text-muted-foreground">
              {$ui("Showing")} {firstShown}-{lastShown} {$ui("of")} {scheduledEmployees.length} {$ui("employees")}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage === 1}
                onClick={() => setCurrentPage(1)}
                aria-label={$ui("First page")}
                className="flex size-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-30"
              >
                <i className="ri-arrow-left-double-line text-sm" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={safePage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label={$ui("Previous page")}
                className="flex size-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-30"
              >
                <i className="ri-arrow-left-s-line text-sm" aria-hidden="true" />
              </button>
              {Array.from({ length: totalPages }).slice(0, 5).map((_, i) => {
                const pNum = i + 1;
                const isActive = pNum === safePage;
                return (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => setCurrentPage(pNum)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex size-7 items-center justify-center rounded-md text-xs font-semibold ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "border border-border text-foreground hover:bg-accent"
                    }`}
                  >
                    {pNum}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={safePage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label={$ui("Next page")}
                className="flex size-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent disabled:cursor-not-allowed disabled:opacity-30"
              >
                <i className="ri-arrow-right-s-line text-sm" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
