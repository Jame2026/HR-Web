import { useMatrixColumns } from "./useMatrixColumns";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { ScheduleMatrixCell } from "./ScheduleMatrixCell";
import { ScheduleMatrixTimeSheetCell } from "./ScheduleMatrixTimeSheetCell";
import { ScheduleMatrixMonthlyTotalsCell } from "./ScheduleMatrixMonthlyTotalsCell";
import type { EmployeeRosterRow, DayColumn, MatrixViewMode } from "./types";

interface ScheduleMatrixRowProps {
  emp: EmployeeRosterRow;
  index: number;
  isSelected: boolean;
  dayColumns: DayColumn[];
  matrixViewMode?: MatrixViewMode;
  onToggleSelect: (id: string) => void;
  onCellClick: (data: any) => void;
  onCellHover: (data: { empId: string; dateString: string; text: string; x: number; y: number; bottom?: number } | null) => void;
}

const AVATAR_TONES = [
  "bg-sky-100 text-sky-700",
  "bg-emerald-100 text-emerald-700",
  "bg-violet-100 text-violet-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
  "bg-teal-100 text-teal-700",
  "bg-indigo-100 text-indigo-700",
  "bg-orange-100 text-orange-700",
];

function getRowBaseColor(_emp: EmployeeRosterRow, _index: number): string {
  return "bg-primary/10";
}

export const ScheduleMatrixRow = memo(function ScheduleMatrixRow({
  emp,
  index,
  isSelected,
  dayColumns,
  matrixViewMode = "roster",
  onToggleSelect,
  onCellClick,
  onCellHover,
}: ScheduleMatrixRowProps) {
  const { matrixColumn } = useMatrixColumns();
  const $ui = useAppUiText();
  const rowBg = isSelected ? "bg-accent" : "bg-card hover:bg-accent/60";
  const rowBaseColor = getRowBaseColor(emp, index);
  const avatarTone = AVATAR_TONES[index % AVATAR_TONES.length];

  return (
    <tr className={`transition-colors ${rowBg}`}>
      {/* Checkbox */}
      <td className={`sticky left-0 z-10 ${rowBg} w-[40px] min-w-[40px] max-w-[40px] px-2.5 py-2 text-center border-b border-r border-border`}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(emp.id)}
          className="rounded border-input text-blue-600 focus:ring-blue-500 cursor-pointer"
        />
      </td>

      {/* Sequence No. */}
      <td {...matrixColumn("No.")} className={`sticky z-10 ${rowBg} w-[48px] min-w-[48px] max-w-[48px] px-2 py-2 text-center text-[11px] font-medium text-muted-foreground border-b border-r border-border font-mono`}>
        {index + 1}
      </td>

      {/* Employee Avatar + Name + Code */}
      <td {...matrixColumn("Employee")} className={`sticky z-10 ${rowBg} w-[210px] min-w-[210px] max-w-[210px] px-3.5 py-2 border-b border-border`}>
        <div className="flex items-center gap-2.5">
          {emp.avatarUrl ? (
            <img
              src={emp.avatarUrl}
              alt={emp.name}
              className="w-7 h-7 rounded-full object-cover shrink-0 ring-1 ring-gray-200"
            />
          ) : (
            <div className={`w-7 h-7 rounded-full font-bold text-[10px] flex items-center justify-center shrink-0 ${avatarTone}`}>
              {$ui(emp.name.slice(0, 2).toUpperCase())}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-foreground truncate leading-tight">
              {emp.name}
            </p>
            {emp.displayId ? (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-primary/10 text-primary border border-primary/20 shrink-0 mt-0.5 max-w-full"
                title={$ui("Biometric ID: {{value0}}", { value0: (emp.displayId) })}
              >
                <i className="ri-fingerprint-line text-[10px]" />
                <span className="truncate">{emp.displayId}</span>
              </span>
            ) : (
              <p className="text-[10px] font-mono text-muted-foreground leading-tight">
                {emp.employeeCode}
              </p>
            )}
          </div>
        </div>
      </td>

      {/* Designation */}
      <td {...matrixColumn("Position")} className={`sticky z-10 ${rowBg} w-[170px] min-w-[170px] max-w-[170px] px-3 py-2 border-b border-border shadow-[4px_0_8px_-2px_rgba(0,0,0,0.06)]`}>
        <p className="text-[11px] font-semibold text-foreground truncate leading-tight">
          {emp.role}
        </p>
        <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider truncate leading-tight mt-0.5">
          {emp.department}
        </p>
      </td>

      {/* S C L Indicator for Time Sheet */}
      {matrixViewMode === "timesheet" && (
        <td {...matrixColumn("HRS")} className={`sticky z-10 ${rowBg} w-[28px] min-w-[28px] max-w-[28px] p-0.5 border-b border-border text-center`}>
          <div className="flex flex-col h-[56px] justify-between items-center py-0 font-mono select-none">
            <span className="w-5 h-[18px] bg-primary text-primary-foreground font-bold text-[9px] flex items-center justify-center rounded-[3px] shadow-2xs">
              S
            </span>
            <span className="w-5 h-[18px] bg-primary/10 ring-1 ring-inset ring-primary/40 text-primary font-bold text-[9px] flex items-center justify-center rounded-[3px] shadow-2xs">
              C
            </span>
            <span className="w-5 h-[18px] bg-emerald-500 text-white font-bold text-[9px] flex items-center justify-center rounded-[3px] shadow-2xs">
              L
            </span>
          </div>
        </td>
      )}

      {/* 31 Day Cells */}
      {dayColumns.map((col) => {
        if (matrixViewMode === "timesheet") {
          return (
            <ScheduleMatrixTimeSheetCell
              key={col.dayNumber}
              empId={emp.id}
              empName={emp.name}
              employeeCode={emp.displayId || emp.employeeCode}
              dateString={col.dateString}
              dayNumber={col.dayNumber}
              cellData={emp.dailySchedules[col.dateString]}
              isHoliday={col.isHoliday}
              rowBaseColor={rowBaseColor}
              onClick={onCellClick}
              onHover={onCellHover}
            />
          );
        }
        return (
          <ScheduleMatrixCell
            key={col.dayNumber}
            empId={emp.id}
            empName={emp.name}
            employeeCode={emp.displayId || emp.employeeCode}
            dateString={col.dateString}
            dayNumber={col.dayNumber}
            cellData={emp.dailySchedules[col.dateString]}
            isHoliday={col.isHoliday}
            isWeekend={col.isWeekend}
            onClick={onCellClick}
            onHover={onCellHover}
          />
        );
      })}

      {/* Monthly Sum Totals */}
      {matrixViewMode === "timesheet" && (
        <ScheduleMatrixMonthlyTotalsCell emp={emp} dayColumns={dayColumns} />
      )}
    </tr>
  );
});
