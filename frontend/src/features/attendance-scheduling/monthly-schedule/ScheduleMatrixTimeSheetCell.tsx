import { useScheduleBadge } from "./useScheduleBadge";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { CellScheduleData } from "./types";

interface Props {
  empId: string;
  empName: string;
  employeeCode: string;
  dateString: string;
  dayNumber: number;
  cellData?: CellScheduleData;
  isHoliday: boolean;
  rowBaseColor: string; // e.g. bg-[#C2410C]
  onClick: (data: any) => void;
  onHover: (data: any) => void;
}

function formatHours(hours: number | null | undefined, off: boolean) {
  if (hours == null) return off ? "0" : "\u2014";
  if (hours <= 0) return "0";
  return hours.toFixed(Number.isInteger(hours) ? 0 : 2);
}

function deficitStyle(hasLost: boolean, dark: boolean) {
  if (!hasLost) return dark ? "text-white/80" : "text-slate-500";
  const border = dark ? "border-white/10" : "border-slate-900/5";
  return "border-t bg-emerald-500 text-white " + border;
}

export const ScheduleMatrixTimeSheetCell = memo(function ScheduleMatrixTimeSheetCell({
  empId,
  empName,
  employeeCode,
  dateString,
  dayNumber,
  cellData,
  isHoliday,
  rowBaseColor,
  onClick,
  onHover,
}: Props) {
  const $ui = useAppUiText();
  const isOff = Boolean(cellData?.isOff || cellData?.shiftCode?.includes("OFF"));
  const leaveCode = cellData?.leaveCode;
  const isLeave = Boolean(leaveCode);

  let cellBg = rowBaseColor;
  let barTone = "bg-primary/70";
  if (isOff) {
    cellBg = "bg-[#1E293B]";
    barTone = "bg-white/25";
  } else if (isLeave) {
    const isSpecialLeave = leaveCode?.startsWith("SST") || leaveCode?.startsWith("VST");
    cellBg = isSpecialLeave ? "bg-orange-100" : "bg-amber-100";
    barTone = "bg-amber-500";
  } else if (isHoliday) {
    cellBg = "bg-orange-50";
    barTone = "bg-orange-400";
  }

  const scheduled = leaveCode ?? String(cellData?.scheduledHours ?? 8);
  const sText = isOff ? "OFF" : scheduled;
  const cText = formatHours(cellData?.clockedHours, isOff);
  const lText = formatHours(cellData?.lostHours, isOff);
  const hasLost = (cellData?.lostHours ?? 0) > 0;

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
      code: cellData?.shiftCode || "OFF",
      currentCode: cellData?.shiftCode || "OFF",
      status: cellData?.status,
      clockIn: cellData?.clockIn,
      clockOut: cellData?.clockOut,
      x,
      y,
    });
  };

  const isDark = isOff;

  return (
    <td
      onMouseEnter={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        onHover({
          empId,
          dateString,
          text: cellData?.tooltipText || sText,
          x: rect.left + rect.width / 2,
          y: rect.top,
          bottom: rect.bottom,
        });
      }}
      onMouseLeave={() => onHover(null)}
      className="relative w-[66px] min-w-[66px] max-w-[66px] cursor-pointer select-none border-b border-r border-border p-0.5 transition-all hover:z-10 hover:ring-2 hover:ring-inset hover:ring-primary/50"
    >
      <div
        className={`w-full overflow-hidden rounded-[3px] font-mono ${cellBg} ${
          isDark ? "text-white" : "text-slate-800"
        }`}
      >
        {/* Tier S: Scheduled */}
        <div style={badge} className="relative flex h-[18px] items-center justify-center px-1 text-[10px] font-bold tracking-tight">
          {!badge && !isOff && !isLeave && (
            <span className={`absolute left-1 h-2.5 w-[2.5px] rounded-full ${barTone}`} />
          )}
          <span className="truncate">{$ui(sText)}</span>
        </div>

        {/* Tier C: Clocked / Actual */}
        <div
          className={`flex h-[18px] items-center justify-center border-t border-b px-1 text-[10px] font-semibold ${
            isDark ? "border-white/20 bg-white/5" : "border-slate-900/5 bg-slate-900/[0.03]"
          }`}
        >
          <span>{$ui(cText)}</span>
        </div>

        {/* Tier L: Lost / Late Deficit */}
        <div
          className={`h-[18px] flex items-center justify-center px-1 text-[10px] font-bold ${
            deficitStyle(hasLost, isDark)
          }`}
        >
          <span>{$ui(lText)}</span>
        </div>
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
