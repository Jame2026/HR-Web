import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { LiveStats } from "../types";

interface DashboardKpiGridProps {
  stats: LiveStats;
  can: (module: string) => boolean;
}

export const DashboardKpiGrid = memo(function DashboardKpiGrid({
  stats,
  can,
}: DashboardKpiGridProps) {
  const $ui = useAppUiText();
  const kpis = [
    { label: "Total Staff", value: stats.employees.toLocaleString(), icon: "ri-group-line", link: "/employees", module: "employees" },
    { label: "Active Today", value: stats.activeEmployees.toLocaleString(), icon: "ri-user-follow-line", link: "/employees", module: "employees" },
    { label: "Open Roles", value: stats.openJobs.toString(), icon: "ri-briefcase-line", link: "/hire", module: "hire" },
    { label: "Pending Leave", value: stats.leavePending.toString(), icon: "ri-calendar-event-line", link: "/leave", module: "leave" },
    { label: "Onboarding", value: stats.onboardingPending.toString(), icon: "ri-user-add-line", link: "/onboarding", module: "onboarding" },
    { label: "Candidates", value: stats.totalCandidates.toString(), icon: "ri-team-line", link: "/hire", module: "hire" },
  ].filter((s) => can(s.module));

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5 mb-5">
      {kpis.map((s) => (
        <Link
          key={s.label}
          to={s.link}
          className="bg-white border border-border rounded-xl p-3 sm:p-3.5 shadow-2xs hover:border-input transition-all group block"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[10.5px] font-bold text-muted-foreground uppercase tracking-wider truncate pr-1">
              {$ui(s.label)}
            </span>
            <i className={`${s.icon} text-muted-foreground group-hover:text-foreground text-sm transition-colors`} />
          </div>
          <p className="text-base sm:text-lg font-bold text-foreground mt-1.5 tabular-nums">
            {s.value}
          </p>
        </Link>
      ))}
    </div>
  );
});
