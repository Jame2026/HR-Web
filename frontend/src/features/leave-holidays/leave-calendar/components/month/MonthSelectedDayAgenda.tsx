import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import { LEAVE_TYPE_CONFIG, MONTHS } from "../../constants";
import { formatDateShort } from "../../dateUtils";

interface MonthSelectedDayAgendaProps {
  selectedDay: number | null;
  month: number;
  year: number;
  selectedDayLeaves: LeaveRequest[];
  onInspectLeave: (l: LeaveRequest) => void;
  onOpenQuickRequest: () => void;
}

export const MonthSelectedDayAgenda = memo(function MonthSelectedDayAgenda({
  selectedDay,
  month,
  year,
  selectedDayLeaves,
  onInspectLeave,
  onOpenQuickRequest,
}: MonthSelectedDayAgendaProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-3xl border border-border p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Day Schedule")}</span>
            <h3 className="text-base font-extrabold text-foreground mt-0.5">
              {selectedDay ? $ui("{{value0}} {{value1}}, {{value2}}", { value0: (MONTHS[month]), value1: (selectedDay), value2: (year) }) : $ui("Select a Day")}
            </h3>
          </div>

          {selectedDayLeaves.length > 0 && (
            <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {selectedDayLeaves.length}{$ui("Away")}</span>
          )}
        </div>

        <div className="space-y-3">
          {selectedDayLeaves.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <i className="ri-calendar-check-line text-3xl block mb-2 text-gray-300" />
              <p className="text-xs font-medium">{$ui("All employees active and in office.")}</p>
              <button
                onClick={onOpenQuickRequest}
                className="mt-3 text-xs font-bold text-primary hover:underline cursor-pointer"
              >{$ui("+ Book Leave on this date")}</button>
            </div>
          ) : (
            selectedDayLeaves.map((l) => {
              const cfg = LEAVE_TYPE_CONFIG[l.leave_type] || LEAVE_TYPE_CONFIG.annual;
              return (
                <div
                  key={l.id}
                  onClick={() => onInspectLeave(l)}
                  className="p-3.5 rounded-2xl border border-border bg-muted hover:bg-accent transition-colors cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-extrabold text-xs text-foreground">
                      {l.employees?.last_name} {l.employees?.first_name}
                    </p>
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${cfg.badgeBg}`}>
                      {$ui(cfg.label)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {l.employees?.role}{" "}{$ui("&middot;")}{" "}{l.employees?.department}
                  </p>
                  <p className="text-[10px] text-muted-foreground font-medium">
                    {$ui(formatDateShort(l.start_date))}{" "}{$ui("&rarr;")}{" "}{$ui(formatDateShort(l.end_date))} ({l.days}{$ui("days)")}</p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
});
