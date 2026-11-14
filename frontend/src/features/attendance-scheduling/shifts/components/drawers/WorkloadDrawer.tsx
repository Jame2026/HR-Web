import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { StaffWorkloadItem } from "../../types";
import { getShiftEmployeeName, getShiftEmployeeInitials } from "../../utils";

interface WorkloadDrawerProps {
  show: boolean;
  onClose: () => void;
  weekDates: Date[];
  staffWorkload: StaffWorkloadItem[];
}

export const WorkloadDrawer = memo(function WorkloadDrawer({
  show,
  onClose,
  weekDates,
  staffWorkload,
}: WorkloadDrawerProps) {
  const $ui = useAppUiText();
  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex justify-end animate-in fade-in duration-200">
      <div className="w-full sm:w-[480px] bg-white h-full shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
        <div className="p-5 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <i className="ri-user-star-line text-amber-400" />
              <span>{$ui("Weekly Staff Workload")}</span>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Hours & shift allocation for")}{$ui(weekDates[0]?.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" }))} – {$ui(weekDates[6]?.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" }))}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="p-5 flex-1 overflow-y-auto space-y-2.5">
          {staffWorkload.map(({ employee: emp, totalHours, shiftCount, isOvertime, isUnscheduled }) => (
            <div
              key={emp.id}
              className={`p-3 rounded-2xl border transition-all ${
                isOvertime
                  ? "bg-amber-50/60 border-amber-200"
                  : isUnscheduled
                    ? "bg-muted border-border opacity-70"
                    : "bg-white border-border shadow-2xs"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary text-xs font-bold flex items-center justify-center overflow-hidden shrink-0">
                    {emp.avatar_url ? (
                      <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      getShiftEmployeeInitials(emp)
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">{getShiftEmployeeName(emp)}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{emp.role || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{emp.department}</p>
                  </div>
                </div>

                <div className="text-right">
                  <span className={`text-xs font-extrabold ${isOvertime ? "text-amber-600" : isUnscheduled ? "text-muted-foreground" : "text-emerald-600"}`}>
                    {totalHours}{$ui("hrs")}</span>
                  <span className="text-[10px] text-muted-foreground block">{shiftCount}{" "}{$ui("shift")}{shiftCount === 1 ? "" : "s"}</span>
                </div>
              </div>

              <div className="mt-2.5 w-full bg-muted rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-full rounded-full ${isOvertime ? "bg-amber-500" : totalHours >= 30 ? "bg-emerald-500" : "bg-primary"}`}
                  style={{ width: `${Math.min(100, (totalHours / 40) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
