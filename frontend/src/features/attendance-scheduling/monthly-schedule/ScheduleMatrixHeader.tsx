import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, memo } from "react";

interface ScheduleMatrixHeaderProps {
  activeTab: "schedules" | "no_schedules";
  setActiveTab: (tab: "schedules" | "no_schedules") => void;
  unscheduledCount: number;
  onNavigateToTemplates?: () => void;
  onNavigateToShifts?: () => void;
}

export const ScheduleMatrixHeader = memo(function ScheduleMatrixHeader({
  activeTab,
  setActiveTab,
  unscheduledCount,
  onNavigateToTemplates,
  onNavigateToShifts,
}: ScheduleMatrixHeaderProps) {
  const $ui = useAppUiText();
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);

  return (
    <div className="space-y-4">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-2xl font-bold text-foreground tracking-tight">{$ui("Attendance Schedule")}</h1>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setHeaderMenuOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary text-primary-foreground rounded-lg text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <span>{$ui("Attendance Schedule")}</span>
            <i className={`ri-arrow-down-s-line transition-transform ${headerMenuOpen ? "rotate-180" : ""}`} />
          </button>

          {headerMenuOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setHeaderMenuOpen(false)} />
              <div className="absolute right-0 top-full mt-1.5 w-52 bg-white border border-border rounded-xl shadow-lg z-30 py-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    window.print();
                  }}
                  className="flex items-center gap-2 w-full px-4 py-2.5 text-foreground hover:bg-accent font-medium cursor-pointer"
                >
                  <i className="ri-printer-line text-sm text-muted-foreground" />{$ui("Print / Export Schedule")}</button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab("schedules")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
            activeTab === "schedules"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >{$ui("Scheduled Staff")}</button>
        <button
          type="button"
          onClick={() => setActiveTab("no_schedules")}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === "no_schedules"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>{$ui("Unscheduled Staff")}</span>
          {unscheduledCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
              {unscheduledCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
});
