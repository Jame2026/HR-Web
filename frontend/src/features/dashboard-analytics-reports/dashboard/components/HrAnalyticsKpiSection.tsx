import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { HrKpiState } from "../types";

interface HrAnalyticsKpiSectionProps {
  hrKpis: HrKpiState;
  showHrInsights: boolean;
  can: (module: string) => boolean;
  rangeLabel: string;
}

export const HrAnalyticsKpiSection = memo(function HrAnalyticsKpiSection({
  hrKpis,
  showHrInsights,
  can,
  rangeLabel,
}: HrAnalyticsKpiSectionProps) {
  const $ui = useAppUiText();
  if (!showHrInsights) return null;

  const kpis = [
    { label: "Attendance Rate", value: `${hrKpis.attendanceRate}%`, icon: "ri-user-follow-line", color: "text-success", bg: "bg-success/10", link: "/attendance", module: "attendance", note: "Last 7 days" },
    { label: "Avg Hours/Day", value: `${hrKpis.avgHoursWorked}h`, icon: "ri-timer-2-line", color: "text-primary", bg: "bg-primary/10", link: "/attendance", module: "attendance", note: "Per employee" },
    { label: "Late Arrival Rate", value: `${hrKpis.lateRate}%`, icon: "ri-time-line", color: hrKpis.lateRate > 15 ? "text-destructive" : "text-warning", bg: hrKpis.lateRate > 15 ? "bg-destructive/10" : "bg-warning/10", link: "/attendance", module: "attendance", note: "Of check-ins" },
    { label: "Training Completion", value: `${hrKpis.trainingCompletionRate}%`, icon: "ri-graduation-cap-line", color: "text-primary", bg: "bg-primary/10", link: "/training", module: "training", note: "All enrollments" },
    { label: "Active Trainings", value: hrKpis.inProgressTrainings.toString(), icon: "ri-book-open-line", color: "text-info", bg: "bg-info/10", link: "/training", module: "training", note: "In progress" },
    { label: "Open Cases", value: hrKpis.openDisciplinaryCases.toString(), icon: "ri-alert-line", color: hrKpis.openDisciplinaryCases > 3 ? "text-destructive" : "text-warning", bg: hrKpis.openDisciplinaryCases > 3 ? "bg-destructive/10" : "bg-warning/10", link: "/disciplinary", module: "disciplinary", note: "Disciplinary" },
  ].filter((kpi) => can(kpi.module));

  return (
    <div className="bg-card border border-border rounded-2xl shadow-2xs p-5 sm:p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold text-foreground">{$ui("HR Analytics KPIs")}</h2>
        <span className="text-[11px] text-muted-foreground">{$ui(rangeLabel)}</span>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            to={kpi.link}
            className="border border-border rounded-xl p-3.5 hover:border-primary/20 transition-all group"
          >
            <div className={`w-7 h-7 flex items-center justify-center rounded-lg mb-2 ${kpi.bg}`}>
              <i className={`${kpi.icon} ${kpi.color} text-sm`} />
            </div>
            <p className={`text-lg font-bold ${kpi.color}`}>{kpi.value}</p>
            <p className="text-[10px] font-semibold text-foreground mt-0.5 leading-tight">{$ui(kpi.label)}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{kpi.note}</p>
          </Link>
        ))}
      </div>

      {/* Attendance Trend Sparkline */}
      {can("attendance") && (
        <div className="border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider">{$ui("7-Day Attendance Trend")}</h3>
            <Link to="/attendance" className="text-[11px] text-primary font-semibold hover:underline">{$ui("Full Report")}</Link>
          </div>
          <div className="flex items-end gap-2 h-20">
            {hrKpis.attendanceTrend.map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full flex items-end justify-center" style={{ height: "56px" }}>
                  <div
                    className={`w-full rounded-t-lg transition-all ${
                      d.rate >= 85 ? "bg-success" : d.rate >= 70 ? "bg-warning" : "bg-destructive"
                    }`}
                    style={{ height: `${Math.max(8, d.rate * 0.56)}px` }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">{d.day}</span>
                <span
                  className={`text-[10px] font-bold ${
                    d.rate >= 85 ? "text-success" : d.rate >= 70 ? "text-warning" : "text-destructive"
                  }`}
                >
                  {d.rate > 0 ? $ui("{{value0}}%", { value0: (d.rate) }) : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
