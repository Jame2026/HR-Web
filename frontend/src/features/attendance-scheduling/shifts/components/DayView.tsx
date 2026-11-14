import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { formatDate, calculateHours, getShiftEmployeeName, getShiftEmployeeInitials } from "../utils";
import type { Shift, ShiftAssignment } from "../types";

interface DayViewProps {
  currentDate: Date;
  dayShifts: Shift[];
  assignments: ShiftAssignment[];
  selectedShift: Shift | null;
  setSelectedShift: (s: Shift | null) => void;
  setShowAssignModal: (v: boolean) => void;
  openCreateModal: (date?: string) => void;
}

export function DayView({
  currentDate, dayShifts, assignments,
  selectedShift, setSelectedShift, setShowAssignModal, openCreateModal,
}: DayViewProps) {
  const $ui = useAppUiText();
  const totalAssigned = dayShifts.reduce((s, sh) => s + (sh.assignmentCount || 0), 0);
  const totalHours = dayShifts.reduce((s, sh) => s + calculateHours(sh.start_time, sh.end_time), 0);

  return (
    <div className="bg-white border border-border rounded-xl p-5 shadow-2xs">
      <div className="flex items-center justify-between pb-4 border-b border-border">
        <div>
          <h3 className="text-base font-bold text-foreground">
            {$ui(currentDate.toLocaleDateString(getUiLocale("en-US"), { weekday: "long", month: "long", day: "numeric", year: "numeric" }))}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {dayShifts.length}{" "}{$ui("shifts scheduled &middot;")}{" "}{totalAssigned}{" "}{$ui("staff assigned &middot;")}{" "}{totalHours}{$ui("total hours")}</p>
        </div>
        <button
          onClick={() => openCreateModal(formatDate(currentDate))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground text-xs font-semibold rounded-lg hover:bg-[#1F336A] transition-colors cursor-pointer"
        >
          <i className="ri-add-line" />{$ui("Add Shift Today")}</button>
      </div>

      {dayShifts.length === 0 ? (
        <div className="py-14 text-center text-muted-foreground">
          <i className="ri-calendar-event-line text-4xl mb-2 block" />
          <p className="text-sm font-semibold text-foreground">{$ui("No shifts scheduled for this day")}</p>
          <button onClick={() => openCreateModal(formatDate(currentDate))} className="mt-3 px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-lg hover:bg-[#1F336A] transition-colors cursor-pointer">{$ui("+ Create Shift")}</button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {dayShifts.map((sh) => {
            const shiftStaff = assignments.filter((a) => a.shift_id === sh.id);
            const isFull = (sh.assignmentCount || 0) >= sh.capacity;
            const isSelected = selectedShift?.id === sh.id;
            return (
              <div
                key={sh.id}
                onClick={() => setSelectedShift(isSelected ? null : sh)}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${isSelected ? "ring-2 ring-primary border-transparent bg-muted" : "border-border bg-white hover:border-border"}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: sh.color || "#253C7D" }} />
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-foreground">{sh.name}</h4>
                        {sh.department && <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-muted text-foreground">{sh.department}</span>}
                        {sh.branches?.name && <span className="text-[11px] text-muted-foreground flex items-center gap-1"><i className="ri-map-pin-line text-xs" /> {sh.branches.name}</span>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{sh.start_time} – {sh.end_time}{" "}{$ui("&middot;")}{" "}{calculateHours(sh.start_time, sh.end_time)}{" "}{$ui("hrs duration")}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-1.5 overflow-hidden">
                      {shiftStaff.map((a) => (
                        <span key={a.id} title={getShiftEmployeeName(a.employee)} className="w-7 h-7 rounded-full border-2 border-white bg-slate-200 text-primary flex items-center justify-center text-[9px] font-bold overflow-hidden">
                          {a.employee?.avatar_url ? <img src={a.employee.avatar_url} alt="" className="w-full h-full object-cover" /> : getShiftEmployeeInitials(a.employee)}
                        </span>
                      ))}
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-md ${isFull ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700 border border-amber-200"}`}>
                      {isFull ? $ui("Fully Staffed") : $ui("{{value0}}/{{value1}} Staffed", { value0: (sh.assignmentCount || 0), value1: (sh.capacity) })}
                    </span>
                    <button
                      onClick={(e) => { e.stopPropagation(); if (isFull) return; setSelectedShift(sh); setShowAssignModal(true); }}
                      disabled={isFull}
                      title={isFull ? $ui("Shift is full") : $ui("Assign staff")}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${isFull ? "bg-muted text-muted-foreground cursor-not-allowed" : "bg-primary/10 hover:bg-primary/20 text-primary cursor-pointer"}`}
                    >
                      {isFull ? $ui("Full") : $ui("+ Assign")}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
