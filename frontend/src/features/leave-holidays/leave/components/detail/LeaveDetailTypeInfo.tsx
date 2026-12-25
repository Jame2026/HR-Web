import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { LeaveDecisionNotes } from "../requests/LeaveDecisionNotes";
import { useLeaveTypeOptions } from "../../hooks/useLeaveTypeOptions";
import { getConfiguredLeaveType } from "../../utils/leaveTypeResolver";
import { withoutClosingNote } from "../../utils/leaveDecisionNotes";
import { LeaveInfoRow } from "./LeaveInfoRow";
import { LeaveSectionCard } from "./LeaveSectionCard";
import {
  formatDateTime,
  formatLeaveTimeRange,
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
  const typeInfo = getConfiguredLeaveType(r.leave_type, useLeaveTypeOptions());
  const periodLabel = r.period === "hourly" ? "Hourly" : r.period === "half" ? "Half shift" : "Daily";
  const timeRange = formatLeaveTimeRange(r);
  const { cleanReason, cleanRemark } = extractReasonAndRemark(r.reason, r.remark);

  const requestedBy = getLeaveEmployeeName(r.employees);

  const statusPill = (() => {
    if (r.status === "approved") {
      return <StatusBadge status="APPROVED" label={$ui("Approved")} size="sm" />;
    }
    if (r.status === "recorded") {
      return <StatusBadge status="RECORDED" label={$ui("Recorded")} size="sm" />;
    }
    if (r.status === "rejected") {
      return <StatusBadge status="REJECTED" label={$ui("Rejected")} size="sm" />;
    }
    if (r.status === "cancelled") {
      return <StatusBadge status="CANCELLED" label={$ui("Cancelled")} size="sm" />;
    }
    return <StatusBadge status="PENDING" label={$ui("Pending")} size="sm" />;
  })();

  return (
    <LeaveSectionCard title={$ui("Leave Type Info")}>
      <dl className="mt-2 text-xs leading-relaxed">
        <LeaveInfoRow label={$ui("Leave Type")}>{typeInfo.name}</LeaveInfoRow>
        <LeaveInfoRow label={$ui("Period Type")}>{$ui(periodLabel)}</LeaveInfoRow>
        <LeaveInfoRow label={$ui("Requested Date")}>{$ui(formatDateTime(r.created_at))}</LeaveInfoRow>
        <LeaveInfoRow label={$ui("From Date")}>{$ui(formatDateWithDay(r.start_date))}</LeaveInfoRow>
        <LeaveInfoRow label={$ui("To Date")}>{$ui(formatDateWithDay(r.end_date))}</LeaveInfoRow>
        <LeaveInfoRow label={$ui("Leave Period")}>
          {r.days} {r.days === 1 ? $ui("Day") : $ui("Days")}
          {timeRange && <span className="text-[11px] text-muted-foreground"> ({timeRange})</span>}
        </LeaveInfoRow>
        <LeaveInfoRow label={$ui("Deduction Period")}>
          <span className="inline-flex items-center gap-2">
            <span>{r.days} {r.days === 1 ? $ui("Day") : $ui("Days")}</span>
            <span className="rounded-full bg-[#8d43ad] px-2.5 py-0.5 text-[10px] font-medium text-white">
              {typeInfo.code} : - {r.days} {$ui(r.days === 1 ? "Day" : "Days")}
            </span>
          </span>
        </LeaveInfoRow>
        <LeaveInfoRow label={$ui("Reason")}>
          <span className="whitespace-pre-wrap">{withoutClosingNote(cleanReason) || "—"}</span>
          <LeaveDecisionNotes request={r} className="mt-0.5 text-muted-foreground" />
        </LeaveInfoRow>
        <LeaveInfoRow label={$ui("Requested on:")}>{$ui(formatDateTime(r.created_at))}</LeaveInfoRow>
        <LeaveInfoRow label={$ui("Requested by:")}>{requestedBy}</LeaveInfoRow>
        {r.status === "recorded" && (
          <LeaveInfoRow label={$ui("Recorded by:")}>{r.recorded_by || "—"}</LeaveInfoRow>
        )}
        <LeaveInfoRow label={$ui("Remark")}>
          <span className="whitespace-pre-wrap">{cleanRemark}</span>
        </LeaveInfoRow>
        <LeaveInfoRow label={$ui("Status")}>{statusPill}</LeaveInfoRow>
      </dl>
    </LeaveSectionCard>
  );
});
