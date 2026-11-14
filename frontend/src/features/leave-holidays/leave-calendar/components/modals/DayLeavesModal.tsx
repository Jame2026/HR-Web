import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { LEAVE_TYPE_CONFIG, MONTHS } from "../../constants";
import { formatDateShort } from "../../dateUtils";

interface DayLeavesModalProps {
  dayLeavesModal: { day: number; leaves: LeaveRequest[] } | null;
  onClose: () => void;
  month: number;
  year: number;
  onInspectLeave: (l: LeaveRequest) => void;
}

export const DayLeavesModal = memo(function DayLeavesModal({
  dayLeavesModal,
  onClose,
  month,
  year,
  onInspectLeave,
}: DayLeavesModalProps) {
  const $ui = useAppUiText();
  if (!dayLeavesModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
              {MONTHS[month]} {dayLeavesModal.day}, {year}
            </span>
            <h3 className="text-base font-extrabold text-foreground mt-0.5">{$ui("All Absences on this Day (")}{dayLeavesModal.leaves.length})
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="space-y-2.5">
          {dayLeavesModal.leaves.map((l) => {
            const cfg = LEAVE_TYPE_CONFIG[l.leave_type] || LEAVE_TYPE_CONFIG.annual;

            return (
              <div
                key={l.id}
                onClick={() => {
                  onClose();
                  onInspectLeave(l);
                }}
                className="p-3.5 bg-muted hover:bg-accent rounded-2xl border border-border flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                    {l.employees?.first_name?.[0]}
                    {l.employees?.last_name?.[0]}
                  </div>
                  <div className="min-w-0">
                    <p className="font-extrabold text-xs text-foreground truncate">
                      {l.employees?.last_name} {l.employees?.first_name}
                    </p>
                    <p className="text-[10px] text-muted-foreground font-medium truncate">
                      {l.employees?.department}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${cfg.badgeBg} block mb-0.5`}>
                    {$ui(cfg.label)}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-medium">
                    {formatDateShort(l.start_date)}{" "}{$ui("&rarr;")}{" "}{formatDateShort(l.end_date)}
                  </span>
                </div>
              </div>
            );
          })}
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
