import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { memo, type ReactNode } from "react";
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

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 py-2 sm:grid-cols-[minmax(180px,25%)_minmax(0,1fr)]">
      <dt className="font-medium text-slate-600 dark:text-slate-300">{label}</dt>
      <dd className="min-w-0 break-words text-slate-700 dark:text-slate-200">{children}</dd>
    </div>
  );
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
      return <StatusBadge status="APPROVED" label={$ui("Approved")} size="sm" />;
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
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
      <h2 className="border-b border-border pb-3 text-xs font-bold uppercase tracking-wide text-info">
        {$ui("Leave Type Info")}
      </h2>

      <dl className="mt-3 text-xs leading-relaxed">
        <DetailRow label={$ui("Leave Type")}>{typeInfo.fullName}</DetailRow>
        <DetailRow label={$ui("Period Type")}>{$ui(periodLabel)}</DetailRow>
        <DetailRow label={$ui("Requested Date")}>{$ui(formatDateTime(r.created_at))}</DetailRow>
        <DetailRow label={$ui("From Date")}>{$ui(formatDateWithDay(r.start_date))}</DetailRow>
        <DetailRow label={$ui("To Date")}>{$ui(formatDateWithDay(r.end_date))}</DetailRow>
        <DetailRow label={$ui("Leave Period")}>
          {r.days} {r.days === 1 ? $ui("Day") : $ui("Days")}
        </DetailRow>
        <DetailRow label={$ui("Deduction Period")}>
          <span className="inline-flex items-center gap-2">
            <span>{r.days} {r.days === 1 ? $ui("Day") : $ui("Days")}</span>
            <span className="rounded-full bg-[#8d43ad] px-2.5 py-0.5 text-[10px] font-medium text-white">
              {typeInfo.code} : - {r.days} {$ui(r.days === 1 ? "Day" : "Days")}
            </span>
          </span>
        </DetailRow>
        <DetailRow label={$ui("Reason")}>
          <span className="whitespace-pre-wrap">{cleanReason}</span>
        </DetailRow>
        <DetailRow label={$ui("Requested on:")}>{$ui(formatDateTime(r.created_at))}</DetailRow>
        <DetailRow label={$ui("Requested by:")}>{requestedBy}</DetailRow>
        <DetailRow label={$ui("Remark")}>
          <span className="whitespace-pre-wrap">{cleanRemark}</span>
        </DetailRow>
        <DetailRow label={$ui("Status")}>{statusPill}</DetailRow>
      </dl>
    </section>
  );
});
