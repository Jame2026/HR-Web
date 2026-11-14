import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { ReportEntry } from "../../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface ProfileSidebarProps {
  manager: ReportEntry | null;
  reports: ReportEntry[];
  interviews: any[];
  canEdit?: boolean;
  onEditManager?: () => void;
}

export const ProfileSidebar = memo(function ProfileSidebar({
  manager,
  reports,
  interviews,
  canEdit = false,
  onEditManager,
}: ProfileSidebarProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-6">
      {/* Org Drill-down */}
      <div className="bg-white rounded-2xl border border-border p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[14px] font-bold text-[#1A1A1A]">{$ui("Reporting Line")}</h3>
          {canEdit && onEditManager && (
            <button
              type="button"
              onClick={onEditManager}
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:text-[#1F336A] hover:underline cursor-pointer transition-colors"
            >
              <i className="ri-edit-line" />
              {manager ? $ui("Change Manager") : $ui("+ Assign Manager")}
            </button>
          )}
        </div>
        {manager && (
          <Link
            to={`/employees/${manager.id}`}
            className="flex items-center gap-3 p-3 rounded-xl hover:bg-accent transition-colors group cursor-pointer border border-border"
          >
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-primary flex items-center justify-center font-bold">
              {(manager.last_name?.[0] || manager.first_name?.[0] || "?")}
            </div>
            <div>
              <p className="text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors">
                {$ui(formatKhmerFullName(manager))}
              </p>
              <p className="text-[11px] text-muted-foreground">{manager.role}{" "}{$ui("— Direct Manager")}</p>
            </div>
            <i className="ri-arrow-right-s-line text-muted-foreground ml-auto" />
          </Link>
        )}
        {!manager && (
          <div className="p-3 bg-muted rounded-xl border border-dashed border-border text-center space-y-2">
            <p className="text-[12px] text-muted-foreground font-medium">{$ui("No direct manager assigned")}</p>
            {canEdit && onEditManager && (
              <button
                type="button"
                onClick={onEditManager}
                className="px-3 py-1 bg-primary hover:bg-[#1F336A] text-primary-foreground text-[11px] font-bold rounded-lg cursor-pointer transition-colors"
              >{$ui("+ Assign Line Manager")}</button>
            )}
          </div>
        )}
      </div>

      {/* Direct Reports */}
      <div className="bg-white rounded-2xl border border-border p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[14px] font-bold text-[#1A1A1A]">{$ui("Direct Reports")}</h3>
          <span className="text-[11px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {reports.length}
          </span>
        </div>
        <div className="space-y-2">
          {reports.length > 0 ? (
            reports.map((r) => (
              <Link
                key={r.id}
                to={`/employees/${r.id}`}
                className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-accent transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
                  {(r.last_name?.[0] || r.first_name?.[0] || "?")}
                </div>
                <div>
                  <p className="text-[13px] font-medium text-foreground">
                    {$ui(formatKhmerFullName(r))}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{r.role}</p>
                </div>
              </Link>
            ))
          ) : (
            <p className="text-[13px] text-muted-foreground">{$ui("No direct reports")}</p>
          )}
        </div>
      </div>

      {/* Upcoming Interviews */}
      <div className="bg-white rounded-2xl border border-border p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[14px] font-bold text-[#1A1A1A]">{$ui("Assigned Interviews")}</h3>
          <span className="text-[11px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {interviews.length}
          </span>
        </div>
        <div className="space-y-3">
          {interviews.length > 0 ? (
            interviews.slice(0, 4).map((iv) => (
              <div key={iv.id} className="p-3 rounded-xl bg-muted border border-border">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-foreground">
                    {iv.candidates?.full_name || $ui("Candidate")}
                  </p>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      iv.status === "scheduled"
                        ? "bg-blue-50 text-blue-700"
                        : iv.status === "completed"
                        ? "bg-green-50 text-green-700"
                        : "bg-muted text-foreground"
                    }`}
                  >
                    {iv.status}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">{iv.candidates?.job_postings?.title || "—"}</p>
                <div className="flex items-center gap-2 mt-2 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-0.5">
                    <i className="ri-calendar-line" />{" "}
                    {iv.scheduled_at
                      ? new Date(iv.scheduled_at).toLocaleDateString(getUiLocale("en-US"), {
                          month: "short",
                          day: "numeric",
                        })
                      : $ui("TBD")}
                  </span>
                  <span className="flex items-center gap-0.5">
                    <i className="ri-time-line" /> {iv.duration_minutes}m
                  </span>
                  <span className="flex items-center gap-0.5">
                    <i className="ri-video-chat-line" /> {iv.type}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <p className="text-[13px] text-muted-foreground">{$ui("No interviews assigned.")}</p>
          )}
        </div>
      </div>

      {/* Quick Links */}
      <div className="bg-white rounded-2xl border border-border p-5">
        <h3 className="text-[14px] font-bold text-[#1A1A1A] mb-3">{$ui("Quick Actions")}</h3>
        <div className="space-y-1">
          <Link
            to="/leave"
            className="flex items-center gap-2 p-2.5 rounded-lg hover:bg-accent text-[13px] text-foreground transition-colors cursor-pointer"
          >
            <i className="ri-calendar-event-line text-muted-foreground" />{$ui("Request Leave")}</Link>
          <Link
            to="/payroll-module"
            className="flex items-center gap-2 p-2.5 rounded-lg hover:bg-accent text-[13px] text-foreground transition-colors cursor-pointer"
          >
            <i className="ri-money-dollar-circle-line text-muted-foreground" />{$ui("View Payslips")}</Link>
          <Link
            to="/settings"
            className="flex items-center gap-2 p-2.5 rounded-lg hover:bg-accent text-[13px] text-foreground transition-colors cursor-pointer"
          >
            <i className="ri-settings-3-line text-muted-foreground" />{$ui("Account Settings")}</Link>
        </div>
      </div>
    </div>
  );
});
