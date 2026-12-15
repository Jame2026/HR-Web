import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { LEAVE_TYPE_CONFIG } from "../../constants";
import { formatDateDisplay } from "../../dateUtils";

interface LeaveInspectModalProps {
  inspectLeave: LeaveRequest | null;
  onClose: () => void;
}

export const LeaveInspectModal = memo(function LeaveInspectModal({
  inspectLeave,
  onClose,
}: LeaveInspectModalProps) {
  const $ui = useAppUiText();
  if (!inspectLeave) return null;

  const cfg = LEAVE_TYPE_CONFIG[inspectLeave.leave_type] || LEAVE_TYPE_CONFIG.annual;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between mb-5">
          <div>
            <span className="text-[10px] font-mono text-muted-foreground font-bold uppercase tracking-wider block">{$ui("SCHEDULED ABSENCE")}</span>
            <h3 className="text-base font-extrabold text-foreground mt-0.5">{$ui("Leave Application Details")}</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Employee Info Header */}
          <div className="flex items-center gap-3 p-3.5 bg-muted rounded-2xl border border-border">
            <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary font-extrabold text-sm flex items-center justify-center shrink-0">
              {inspectLeave.employees?.first_name?.[0]}
              {inspectLeave.employees?.last_name?.[0]}
            </div>
            <div className="min-w-0">
              <h4 className="font-extrabold text-sm text-foreground truncate">
                {inspectLeave.employees?.last_name} {inspectLeave.employees?.first_name}
              </h4>
              <p className="text-[11px] text-muted-foreground font-medium truncate">
                {inspectLeave.employees?.role || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{inspectLeave.employees?.department || $ui("General")}
              </p>
            </div>
          </div>

          {/* Type and Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-muted rounded-2xl border border-border">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Leave Type")}</span>
              <span className={`text-xs font-extrabold mt-1 inline-flex items-center gap-1 ${cfg.text}`}>
                <i className={cfg.icon} />
                {$ui(cfg.label)}
              </span>
            </div>

            <div className="p-3 bg-muted rounded-2xl border border-border">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Status")}</span>
              <span
                className={`text-xs font-extrabold mt-1 inline-flex items-center gap-1 capitalize ${
                  ({
                    approved: "text-emerald-700",
                    recorded: "text-sky-700",
                  } as Record<string, string>)[inspectLeave.status] ?? "text-amber-700"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    ({
                      approved: "bg-emerald-500",
                      recorded: "bg-sky-500",
                    } as Record<string, string>)[inspectLeave.status] ?? "bg-amber-500"
                  }`}
                />
                {inspectLeave.status}
              </span>
            </div>
          </div>

          {/* Dates & Duration info */}
          <div className="p-3.5 bg-muted rounded-2xl border border-border text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{$ui("Total Duration:")}</span>
              <strong className="font-extrabold text-foreground">
                {inspectLeave.days}{" "}{$ui("working")}{" "}{inspectLeave.days === 1 ? $ui("day") : $ui("days")}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{$ui("Date Range:")}</span>
              <span className="font-semibold text-foreground">
                {$ui(formatDateDisplay(inspectLeave.start_date))}{" "}{$ui("&rarr;")}{" "}{$ui(formatDateDisplay(inspectLeave.end_date))}
              </span>
            </div>
          </div>

          {/* Reason */}
          {inspectLeave.reason && (
            <div>
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Reason & Context")}</span>
              <p className="text-xs text-foreground bg-muted rounded-2xl p-3.5 border border-border leading-relaxed whitespace-pre-wrap">
                {inspectLeave.reason}
              </p>
            </div>
          )}
        </div>

        <div className="pt-5 mt-4 border-t border-border flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >{$ui("Close")}</button>
        </div>
      </div>
    </div>
  );
});
