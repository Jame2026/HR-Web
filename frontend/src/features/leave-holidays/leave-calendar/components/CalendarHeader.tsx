import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../types";
import { CalendarExportMenu } from "./CalendarExportMenu";

interface CalendarHeaderProps {
  viewMode: "month" | "timeline" | "agenda";
  setViewMode: (mode: "month" | "timeline" | "agenda") => void;
  filteredLeaves: LeaveRequest[];
  month: number;
  year: number;
  onOpenQuickRequest: () => void;
}

export const CalendarHeader = memo(function CalendarHeader({
  viewMode,
  setViewMode,
  filteredLeaves,
  month,
  year,
  onOpenQuickRequest,
}: CalendarHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 bg-white p-5 sm:p-6 rounded-3xl border border-border shadow-2xs">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-primary/10 text-primary tracking-wider uppercase">{$ui("Schedule & Availability")}</span>
          <span className="text-gray-300">{$ui("&bull;")}</span>
          <span className="text-xs text-muted-foreground font-medium flex items-center gap-1">
            <i className="ri-time-line text-muted-foreground" />{$ui("Live Sync")}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-2.5">{$ui("Leave Schedule Calendar")}</h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-2xl">{$ui("Visual team availability, department coverage tracking, and real-time absence planning.")}</p>
      </div>

      {/* Responsive Actions & Switcher Container */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full lg:w-auto shrink-0">
        {/* Call to Actions */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            onClick={onOpenQuickRequest}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-extrabold transition-all shadow-xs hover:shadow-sm cursor-pointer active:scale-98"
          >
            <i className="ri-add-circle-line text-base" />
            <span>{$ui("Request Leave")}</span>
          </button>

          <CalendarExportMenu
            filteredLeaves={filteredLeaves}
            month={month}
            year={year}
          />
        </div>

        {/* View Switcher */}
        <div className="flex items-center bg-muted p-1 rounded-xl border border-border w-full sm:w-auto justify-between sm:justify-start">
          <button
            onClick={() => setViewMode("month")}
            className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              viewMode === "month"
                ? "bg-white text-primary shadow-xs"
                : "text-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-calendar-2-line" />
            <span>{$ui("Month")}</span>
          </button>
          <button
            onClick={() => setViewMode("timeline")}
            className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              viewMode === "timeline"
                ? "bg-white text-primary shadow-xs"
                : "text-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-bar-chart-horizontal-line" />
            <span>{$ui("Timeline")}</span>
          </button>
          <button
            onClick={() => setViewMode("agenda")}
            className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              viewMode === "agenda"
                ? "bg-white text-primary shadow-xs"
                : "text-foreground hover:text-foreground"
            }`}
          >
            <i className="ri-list-check" />
            <span>{$ui("Agenda")}</span>
          </button>
        </div>
      </div>
    </div>
  );
});
