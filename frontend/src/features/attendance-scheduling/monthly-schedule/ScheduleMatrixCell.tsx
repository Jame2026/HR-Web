import { useScheduleBadge } from "./useScheduleBadge";
import { memo } from "react";
import { getShiftPillStyle, getStatusUnderlineColor } from "./shiftCodeStyles";
import type { CellScheduleData } from "./types";

interface ScheduleMatrixCellProps {
  empId: string;
  empName: string;
  employeeCode: string;
  dateString: string;
  dayNumber: number;
  cellData?: CellScheduleData;
  isHoliday: boolean;
  isWeekend: boolean;
  onClick: (data: {
    empId: string;
    empName: string;
    employeeCode: string;
    dateString: string;
    dayNumber: number;
    code: string;
    currentCode?: string;
    status?: string;
    clockIn?: string | null;
    clockOut?: string | null;
    x: number;
    y: number;
  }) => void;
  onHover: (data: { empId: string; dateString: string; text: string; x: number; y: number; bottom?: number } | null) => void;
}

export const ScheduleMatrixCell = memo(function ScheduleMatrixCell({
  empId,
  empName,
  employeeCode,
  dateString,
  dayNumber,
  cellData,
  isHoliday,
  isWeekend,
  onClick,
  onHover,
}: ScheduleMatrixCellProps) {
  const code = cellData?.shiftCode || "OFF";
  const weekendColor = isWeekend ? "bg-muted/60" : "";
  const pillStyle = getShiftPillStyle(code, isHoliday);
  const underlineColor = getStatusUnderlineColor(cellData?.status || "future");

  const badge = useScheduleBadge(cellData, Boolean(isHoliday));
  const handleClick = (clientX: number, clientY: number, cellEl?: HTMLElement | null) => {
    let x = clientX;
    let y = clientY;
    if (x === 0 && y === 0 && cellEl) {
      const rect = cellEl.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.bottom;
    }
    onClick({
      empId,
      empName,
      employeeCode,
      dateString,
      dayNumber,
      code,
      currentCode: code || "OFF",
      status: cellData?.status,
      clockIn: cellData?.clockIn,
      clockOut: cellData?.clockOut,
      x,
      y,
    });
  };

  return (
    <td
      onMouseEnter={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onHover({
          empId,
          dateString,
          text: cellData?.tooltipText || code,
          x: rect.left + rect.width / 2,
          y: rect.top,
          bottom: rect.bottom,
        });
      }}
      onMouseLeave={() => onHover(null)}
      className={`group relative w-[66px] min-w-[66px] max-w-[66px] cursor-pointer border-b border-r border-border p-1 text-center transition-all ${
        isHoliday ? "bg-orange-50/40" : weekendColor
      } hover:z-10 hover:ring-2 hover:ring-inset hover:ring-primary/50`}
    >
      <div className="flex flex-col items-center justify-center py-0.5">
        <span
          style={badge}
          className={`block w-full max-w-[60px] truncate rounded px-1 py-1 text-center text-[10px] font-bold leading-none tracking-tight select-none ${pillStyle.bg} ${pillStyle.text}`}
        >
          {code}
        </span>
        <div className={`mt-1 h-[2px] w-6 rounded-full transition-opacity ${underlineColor}`} />
      </div>
      <button type="button"
        onClick={(e) => handleClick(e.clientX, e.clientY, e.currentTarget)}
        onContextMenu={(e) => {
          e.preventDefault();
          handleClick(e.clientX, e.clientY, e.currentTarget);
        }}
        aria-haspopup="menu" aria-label={empName + " " + dateString + " " + (cellData?.shiftCode ?? "OFF")}
        className="absolute inset-0 w-full focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary" />
    </td>
  );
});
