import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, Fragment } from "react";
import { Link } from "react-router-dom";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";

interface LeaveRequestsSectionProps {
  showLeave: boolean;
  leaveRequests: any[];
}

export const LeaveRequestsSection = memo(function LeaveRequestsSection({
  showLeave,
  leaveRequests,
}: LeaveRequestsSectionProps) {
  const $ui = useAppUiText();
  if (!showLeave) return null;

  return (
    <div className="mb-6">
      <div className="bg-card border border-border rounded-2xl shadow-2xs p-5 sm:p-6 w-full">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-foreground">{$ui("Recent Leave Requests")}</h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Latest time-off requests submitted by team members")}</p>
          </div>
          <Link to="/leave" className="text-[11px] text-primary font-bold hover:underline">{$ui("View All")}</Link>
        </div>
        <div className="border border-border rounded-xl overflow-hidden">
          {/* Desktop table header */}
          <div className="hidden sm:grid grid-cols-4 bg-muted px-4 py-2.5 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
            <span>{$ui("Employee")}</span>
            <span>{$ui("Type")}</span>
            <span>{$ui("Dates")}</span>
            <span>{$ui("Status")}</span>
          </div>
          {leaveRequests.length > 0 ? (
            leaveRequests.map((l) => (
              <Fragment key={l.id}>
                {/* Desktop row */}
                <div className="hidden sm:grid grid-cols-4 items-center px-4 py-3 border-t border-border/60 text-[13px]">
                  <span className="text-foreground font-medium truncate">
                    {l.employees ? $ui("{{value0}} {{value1}}", { value0: (l.employees.last_name), value1: (l.employees.first_name) }) : $ui("Unknown")}
                  </span>
                  <span className="text-foreground capitalize">{l.leave_type}</span>
                  <span className="text-muted-foreground">
                    {$ui(l.start_date?.slice(5))} - {$ui(l.end_date?.slice(5))}
                  </span>
                  <span>
                    <StatusBadge status={l.status} label={l.status} size="sm" className="capitalize" />
                  </span>
                </div>
                {/* Mobile card */}
                <div className="sm:hidden flex items-center justify-between px-4 py-3 border-t border-border/60">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-foreground truncate">
                      {l.employees ? $ui("{{value0}} {{value1}}", { value0: (l.employees.last_name), value1: (l.employees.first_name) }) : $ui("Unknown")}
                    </p>
                    <p className="text-[11px] text-muted-foreground capitalize mt-0.5">
                      {l.leave_type}{" "}{$ui("&middot;")}{" "}{$ui(l.start_date?.slice(5))} – {$ui(l.end_date?.slice(5))}
                    </p>
                  </div>
                  <StatusBadge status={l.status} label={l.status} size="sm" className="shrink-0 capitalize ml-2" />
                </div>
              </Fragment>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
              <div className="mb-2.5 flex size-10 items-center justify-center rounded-full bg-muted">
                <i aria-hidden="true" className="ri-calendar-event-line text-lg" />
              </div>
              <p className="text-[13px] font-medium text-foreground">{$ui("No leave requests yet")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
