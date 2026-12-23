import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveRequest } from "@/features/leave-holidays";
import { LeaveDecisionNotes } from "@/features/leave-holidays/leave/components/requests/LeaveDecisionNotes";
import { withoutClosingNote } from "@/features/leave-holidays/leave/utils/leaveDecisionNotes";
import { stripEmojis } from "@/shared/lib/stripEmojis";

interface LeaveRequestsListProps {
  requests: LeaveRequest[];
  onCancelRequest?: (req: LeaveRequest, reason?: string) => Promise<void>;
  cancellingId?: string | null;
}

const STATUS_COLOR: Record<string, string> = {
  approved: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60",
  recorded: "bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60",
  pending: "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60",
  rejected: "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60",
  cancelled: "bg-muted text-foreground border border-border",
};

const STATUS_BADGE_STYLE: Record<string, { box: string; icon: string }> = {
  approved: {
    box: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400",
    icon: "ri-checkbox-circle-line",
  },
  recorded: {
    box: "bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400",
    icon: "ri-file-check-line",
  },
  rejected: {
    box: "bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400",
    icon: "ri-close-circle-line",
  },
  cancelled: {
    box: "bg-muted text-foreground",
    icon: "ri-indeterminate-circle-line",
  },
};
const DEFAULT_STATUS_BADGE = {
  box: "bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400",
  icon: "ri-time-line",
};

function formatLeaveDateRange(start: string, end: string, days: number): string {
  if (!start) return "";
  const startDate = new Date(start);
  const startStr = startDate.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" });
  if (!end || start === end) {
    return `${startStr} · ${days} day${days !== 1 ? "s" : ""}`;
  }
  const endDate = new Date(end);
  const endStr = endDate.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" });
  return `${startStr} – ${endStr} · ${days} days`;
}

function cleanReason(reason?: string | null): string {
  if (!reason) return "";
  return stripEmojis(
    reason
      .replace(/\[Approval Condition:[^\]]+\]/gi, "")
      .replace(/\[Stage:[^\]]+\]/g, "")
      .replace(/\[Attachment:[^\]]+\]/g, "")
      .replace(/\[Category:[^\]]+\]/g, "")
  ).trim();
}

export const LeaveRequestsList: React.FC<LeaveRequestsListProps> = ({
  requests,
  onCancelRequest,
  cancellingId,
}) => {
  const $ui = useAppUiText();
  const [selectedForCancel, setSelectedForCancel] = React.useState<LeaveRequest | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = React.useState("");

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 bg-white border border-border rounded-xl text-muted-foreground p-6 text-center">
        <i className="ri-calendar-event-line text-2xl mb-1.5 text-slate-300 dark:text-foreground" />
        <p className="text-xs font-semibold text-foreground">{$ui("No leave requests found")}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Your submitted leave history will appear here.")}</p>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white border border-border rounded-xl overflow-hidden shadow-2xs">
        <div className="bg-muted px-3.5 py-2 border-b border-border flex items-center justify-between">
          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Request History")}</span>
          <span className="text-[10px] font-semibold text-muted-foreground bg-slate-200/60 dark:bg-slate-700/60 px-1.5 py-0.2 rounded-full">
            {requests.length}
          </span>
        </div>

        <div className="divide-y divide-border">
          {requests.map((r) => {
            const reason = withoutClosingNote(cleanReason(r.reason));
            const hasEndorsed = (r.reason || "").includes("[Stage: Manager Endorsed") || (r.reason || "").includes("[Stage: BU Admin Endorsed");
            const isPending = r.status === "pending";

            return (
              <div
                key={r.id}
                className="flex items-start gap-3 p-3 sm:p-3.5 hover:bg-accent transition-colors"
              >
                <div
                  className={`w-7 h-7 flex items-center justify-center rounded-lg shrink-0 mt-0.5 ${
                    (STATUS_BADGE_STYLE[r.status] ?? DEFAULT_STATUS_BADGE).box
                  }`}
                >
                  <i
                    className={`text-xs ${
                      (STATUS_BADGE_STYLE[r.status] ?? DEFAULT_STATUS_BADGE).icon
                    }`}
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground capitalize">
                      {r.leave_type}{$ui("Leave")}</p>
                    <div className="flex items-center gap-2 shrink-0">
                      {r.status === "pending" && hasEndorsed ? (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />{$ui("Step 2: HR Pending")}</span>
                      ) : (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                            STATUS_COLOR[r.status] || "bg-muted text-foreground"
                          }`}
                        >
                          {r.status}
                        </span>
                      )}

                      {isPending && onCancelRequest && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedForCancel(r);
                            setCancelReasonInput("");
                          }}
                          disabled={cancellingId === r.id}
                          className="px-2 py-0.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-800 dark:text-amber-300 text-[10px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                          title={$ui("Withdraw / cancel pending request")}
                        >
                          {cancellingId === r.id ? (
                            <span className="w-2.5 h-2.5 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <i className="ri-close-line text-xs" />
                          )}
                          <span>{$ui("Cancel")}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
                    {formatLeaveDateRange(r.start_date, r.end_date, r.days)}
                  </p>

                  {reason && (
                    <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1 italic">{$ui("&ldquo;")}{reason}{$ui("&rdquo;")}</p>
                  )}
                  <LeaveDecisionNotes request={r} className="mt-0.5 text-[11px] text-muted-foreground" />

                  <div className="flex items-center gap-3 mt-1">
                    <p className="text-[10px] text-muted-foreground">{$ui("Requested")}{new Date(r.created_at).toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" })}
                    </p>
                    {((r.reason?.match(/\[Attachment:\s*(https?:\/\/[^\]\s]+)\]/gi) || []).length > 0 || r.attachment_url) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                        <i className="ri-attachment-line text-[11px]" />
                        <span>
                          {((r.reason?.match(/\[Attachment:\s*(https?:\/\/[^\]\s]+)\]/gi) || []).length || (r.attachment_url ? 1 : 0))}{" "}{$ui("attachment(s)")}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cancel Request Confirmation Modal */}
      {selectedForCancel && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-sm w-full p-4 border border-border shadow-xl space-y-3">
            <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400 font-bold text-sm">
              <i className="ri-alert-line text-lg" />
              <span>{$ui("Cancel Leave Request")}</span>
            </div>
            <p className="text-xs text-foreground leading-relaxed">{$ui("Are you sure you want to withdraw your")}<strong>{selectedForCancel.leave_type}</strong>{" "}{$ui("leave request (")}{selectedForCancel.days}{$ui("day(s))?")}</p>
            <div>
              <label className="block text-[10px] font-semibold text-muted-foreground mb-1">{$ui("Reason for cancellation (optional):")}</label>
              <input
                type="text"
                placeholder={$ui("e.g. Schedule changed, postponed trip...")}
                value={cancelReasonInput}
                onChange={(e) => setCancelReasonInput(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-muted border border-border rounded-lg text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1 border-t border-border">
              <button
                type="button"
                onClick={() => setSelectedForCancel(null)}
                disabled={Boolean(cancellingId)}
                className="px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-foreground hover:bg-accent cursor-pointer"
              >{$ui("Keep Request")}</button>
              <button
                type="button"
                onClick={async () => {
                  if (onCancelRequest && selectedForCancel) {
                    await onCancelRequest(selectedForCancel, cancelReasonInput);
                    setSelectedForCancel(null);
                  }
                }}
                disabled={Boolean(cancellingId)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                {cancellingId ? (
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <i className="ri-close-circle-line" />
                )}
                <span>{$ui("Confirm Cancel")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
