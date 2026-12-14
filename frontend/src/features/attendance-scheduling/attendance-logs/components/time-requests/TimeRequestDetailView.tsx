import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { TimeRequest, Employee } from "../../types";
import { TimeRequestEmployeeCard } from "./TimeRequestEmployeeCard";
import { TimeRequestOverviewCard } from "./TimeRequestOverviewCard";
import { TimeRequestInfoCards } from "./TimeRequestInfoCards";

interface TimeRequestDetailViewProps {
  request: TimeRequest;
  onBack: () => void;
  employee?: Employee | null;
  canApprove?: boolean;
  isSuperAdmin?: boolean;
  onApprove?: (r: TimeRequest) => void;
  onRequestReject?: (r: TimeRequest) => void;
  onRequestDelete?: (r: TimeRequest) => void;
}

/**
 * Show request details and permitted actions, delegating decisions to the parent.
 */
export const TimeRequestDetailView = memo(function TimeRequestDetailView({
  request: r,
  onBack,
  employee,
  canApprove,
  isSuperAdmin,
  onApprove,
  onRequestReject,
  onRequestDelete,
}: TimeRequestDetailViewProps) {
  const $ui = useAppUiText();
  const statusStyles = {
    record: { label: "Record", icon: "ri-file-list-line text-xs", colors: "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800" },
    approved: { label: "Approved", icon: "ri-checkbox-circle-fill text-emerald-600 text-xs", colors: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/80" },
    rejected: { label: "Rejected", icon: "ri-close-circle-fill text-rose-600 text-xs", colors: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/80" },
    cancelled: { label: "Cancelled", icon: "ri-close-line text-[11px]", colors: "bg-muted text-foreground border-border" },
    pending: { label: "Pending", icon: "ri-time-line text-[11px]", colors: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/80" },
  };
  const status = statusStyles[r.status] ?? statusStyles.pending;
  return (
    <div className="w-full space-y-3 pb-8">
      {/* 1. Back button */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 bg-white border border-blue-200/70 dark:border-slate-700 rounded-md hover:bg-blue-50/80 dark:hover:bg-slate-700/60 shadow-2xs transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-line text-xs" />
          <span>{$ui("Back to Time Requests")}</span>
        </button>
      </div>

      {/* 2. Header Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight">{$ui("Time Request Detail")}</h1>

        <div className="flex items-center gap-2">
          {canApprove && r.status === "pending" && (
            <>
              <button
                type="button"
                onClick={() => onRequestReject?.(r)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md text-white bg-rose-600 hover:bg-rose-700 shadow-2xs transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-xs" />
                <span>{$ui("Reject")}</span>
              </button>
              <button
                type="button"
                onClick={() => onApprove?.(r)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md text-white bg-teal-600 hover:bg-teal-700 shadow-2xs transition-colors cursor-pointer"
              >
                <i className="ri-check-line text-xs" />
                <span>{$ui("Approve")}</span>
              </button>
            </>
          )}

          {isSuperAdmin && onRequestDelete && (
            <button
              type="button"
              onClick={() => onRequestDelete?.(r)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800 shadow-2xs transition-colors cursor-pointer"
            >
              <i className="ri-delete-bin-line text-xs" />
              <span>{$ui("Delete")}</span>
            </button>
          )}

          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${status.colors}`}>
            <i className={status.icon} />
            <span>{$ui(status.label)}</span>
          </span>
        </div>
      </div>

      {/* 3. Employee Profile Card (Full Corarl / Leave format) */}
      <TimeRequestEmployeeCard request={r} employee={employee} />

      {/* 4. Hero & Time Overview Cards */}
      <TimeRequestOverviewCard request={r} />

      {/* 5. Location, Remark & Media Cards */}
      <TimeRequestInfoCards request={r} />
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card px-5 py-4 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-xs text-muted-foreground">{$ui("Created by")}</p>
          <p className="break-words text-sm font-semibold text-foreground">{r.creator_name || "—"}</p>
        </div>
        <div>
          <p className="mb-1 text-xs text-muted-foreground">{$ui(r.status === "rejected" ? "Rejected by" : "Approved by")}</p>
          <p className="break-words text-sm font-semibold text-foreground">{r.status === "pending" ? "—" : r.approved_by_name || "—"}</p>
        </div>
      </div>
    </div>
  );
});
