import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import {
  getLeaveTypeDisplay,
  formatDateTime,
  getLeaveEmployeeName,
  extractReasonAndRemark,
} from "../../utils/leaveDisplayUtils";

interface LeaveDetailTypeInfoProps {
  request: LeaveRequest;
}

function formatDateWithDay(dateStr?: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dayName = days[d.getDay()];
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${dayName} ${day}/${month}/${year}`;
}

export const LeaveDetailTypeInfo = memo(function LeaveDetailTypeInfo({
  request: r,
}: LeaveDetailTypeInfoProps) {
  const $ui = useAppUiText();
  const typeInfo = getLeaveTypeDisplay(r.leave_type);
  const periodLabel = r.period === "hourly" ? "Hourly" : r.period === "half" ? "Half shift" : "Daily";
  const { cleanReason, cleanRemark } = extractReasonAndRemark(r.reason, r.remark);

  const requestedBy = getLeaveEmployeeName(r.employees);

  const statusPill = (() => {
    if (r.status === "approved") {
      return (
        <span className="px-2.5 py-0.5 bg-emerald-600 text-white text-[10px] font-extrabold uppercase rounded tracking-wider shadow-2xs">{$ui("Approved")}</span>
      );
    }
    if (r.status === "rejected") {
      return (
        <span className="px-2.5 py-0.5 bg-rose-600 text-white text-[10px] font-extrabold uppercase rounded tracking-wider shadow-2xs">{$ui("Rejected")}</span>
      );
    }
    if (r.status === "cancelled") {
      return (
        <span className="px-2.5 py-0.5 bg-muted-foreground text-white text-[10px] font-extrabold uppercase rounded tracking-wider shadow-2xs">{$ui("Cancelled")}</span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 bg-sky-500 text-white text-[10px] font-extrabold uppercase rounded tracking-wider shadow-2xs">{$ui("Pending")}</span>
    );
  })();

  return (
    <div className="bg-white rounded-2xl border border-border p-4 sm:p-5 shadow-2xs space-y-3">
      {/* Header with Title & Status Pill */}
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <span className="text-[#0284c7] dark:text-sky-400 font-bold text-xs tracking-wider uppercase">{$ui("Leave Request Details")}</span>
        {statusPill}
      </div>

      {/* Top 2 Items */}
      <div className="space-y-1.5 text-xs">
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("Leave Type")}</span>
          <span className="font-semibold text-foreground">{typeInfo.fullName}</span>
        </div>
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("Period Type")}</span>
          <span className="font-semibold text-foreground">
            {$ui(periodLabel)}
          </span>
        </div>
      </div>

      {/* 2-Column Key-Value Grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs pt-1 border-t border-border">
        {/* Row 1 */}
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("Requested Date")}</span>
          <span className="font-semibold text-foreground">{$ui(formatDateTime(r.created_at))}</span>
        </div>
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("From Date")}</span>
          <span className="font-semibold text-foreground">{$ui(formatDateWithDay(r.start_date))}</span>
        </div>

        {/* Row 2 */}
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("Leave Period")}</span>
          <span className="font-semibold text-foreground">{r.days} {r.days === 1 ? $ui("Day") : $ui("Days")}</span>
        </div>
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("Deduction Period")}</span>
          <span className="inline-block mt-0.5 px-2 py-0.5 bg-[#7e22ce] text-white text-[10px] font-bold rounded shadow-2xs">
            {typeInfo.code} : - {r.days}{$ui("Day")}</span>
        </div>

        {/* Row 3 */}
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("Reason")}</span>
          <span className="font-semibold text-foreground break-words">{cleanReason}</span>
        </div>
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("Requested On")}</span>
          <span className="font-semibold text-foreground">{$ui(formatDateTime(r.created_at))}</span>
        </div>

        {/* Row 4 */}
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("Remark")}</span>
          <span className="font-semibold text-foreground break-words">{cleanRemark}</span>
        </div>
        <div>
          <span className="text-muted-foreground text-[11px] block">{$ui("Requested By")}</span>
          <span className="font-semibold text-foreground">{requestedBy}</span>
        </div>
      </div>
    </div>
  );
});
