import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, Fragment } from "react";
import { Link } from "react-router-dom";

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
      <div className="bg-white border border-border rounded-2xl shadow-2xs p-5 sm:p-6 w-full">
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
                <div className="hidden sm:grid grid-cols-4 px-4 py-3 border-t border-gray-50 text-[13px]">
                  <span className="text-foreground font-medium truncate">
                    {l.employees ? $ui("{{value0}} {{value1}}", { value0: (l.employees.last_name), value1: (l.employees.first_name) }) : $ui("Unknown")}
                  </span>
                  <span className="text-foreground capitalize">{l.leave_type}</span>
                  <span className="text-muted-foreground">
                    {$ui(l.start_date?.slice(5))} - {$ui(l.end_date?.slice(5))}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        l.status === "approved"
                          ? "bg-emerald-500"
                          : l.status === "pending"
                          ? "bg-amber-500"
                          : "bg-rose-500"
                      }`}
                    />
                    <span className="text-foreground capitalize">{l.status}</span>
                  </span>
                </div>
                {/* Mobile card */}
                <div className="sm:hidden flex items-center justify-between px-4 py-3 border-t border-gray-50">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-foreground truncate">
                      {l.employees ? $ui("{{value0}} {{value1}}", { value0: (l.employees.last_name), value1: (l.employees.first_name) }) : $ui("Unknown")}
                    </p>
                    <p className="text-[11px] text-muted-foreground capitalize mt-0.5">
                      {l.leave_type}{" "}{$ui("&middot;")}{" "}{$ui(l.start_date?.slice(5))} – {$ui(l.end_date?.slice(5))}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] font-semibold px-2.5 py-1 rounded-full capitalize ml-2 ${
                      l.status === "approved"
                        ? "bg-emerald-100 text-emerald-700"
                        : l.status === "pending"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {l.status}
                  </span>
                </div>
              </Fragment>
            ))
          ) : (
            <p className="text-center py-8 text-[13px] text-muted-foreground">{$ui("No leave requests yet")}</p>
          )}
        </div>
      </div>
    </div>
  );
});
