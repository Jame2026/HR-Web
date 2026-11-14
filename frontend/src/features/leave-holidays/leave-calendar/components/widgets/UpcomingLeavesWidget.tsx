import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { LEAVE_TYPE_CONFIG } from "../../constants";
import { formatDateShort } from "../../dateUtils";

interface UpcomingLeavesWidgetProps {
  upcomingLeaves: LeaveRequest[];
  onInspectLeave: (l: LeaveRequest) => void;
}

export const UpcomingLeavesWidget = memo(function UpcomingLeavesWidget({
  upcomingLeaves,
  onInspectLeave,
}: UpcomingLeavesWidgetProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-3xl border border-border p-5 sm:p-6 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-extrabold text-foreground">{$ui("Upcoming Leave Schedule")}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Approved absences in next 30 days")}</p>
        </div>
      </div>

      <div className="space-y-2.5">
        {upcomingLeaves.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">{$ui("No scheduled leaves in the next 30 days")}</p>
        ) : (
          upcomingLeaves.map((l) => {
            const cfg = LEAVE_TYPE_CONFIG[l.leave_type] || LEAVE_TYPE_CONFIG.annual;
            return (
              <div
                key={l.id}
                onClick={() => onInspectLeave(l)}
                className="p-3 bg-muted hover:bg-accent rounded-2xl border border-border flex items-center justify-between gap-3 transition-colors cursor-pointer"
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
                    {$ui(formatDateShort(l.start_date))}{" "}{$ui("&rarr;")}{" "}{$ui(formatDateShort(l.end_date))}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});
