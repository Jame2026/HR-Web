import { OutsideCheckoutChip } from "./OutsideCheckoutChip";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord } from "../types";
import { STATUS_CONFIG, formatTime, calcHours } from "../constants";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName, getAttendanceEmployeeInitials } from "../utils/employeeNameUtils";

interface RecordDetailsBodyProps {
  selectedRecord: AttendanceRecord;
}

export const RecordDetailsBody = memo(function RecordDetailsBody({
  selectedRecord,
}: RecordDetailsBodyProps) {
  const $ui = useAppUiText();
  const isEarly = (selectedRecord.status === "early" || (selectedRecord.early_leave_minutes != null && selectedRecord.early_leave_minutes > 0)) && Boolean(selectedRecord.clock_out);
  const cfg = isEarly ? STATUS_CONFIG.early : (STATUS_CONFIG[selectedRecord.status] || STATUS_CONFIG.ontime || STATUS_CONFIG.present);
  const isVisiting = selectedRecord.work_location_id !== selectedRecord.employees?.default_work_location_id && !!selectedRecord.employees?.default_work_location_id;

  return (
    <div className="p-6 space-y-5">
      {/* Employee Card */}
      {selectedRecord.employees && (
        <div className="flex items-center gap-3.5 p-4 bg-muted rounded-2xl border border-border">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-[#17254E] text-white flex items-center justify-center font-bold text-sm shadow-xs overflow-hidden">
            {selectedRecord.employees.avatar_url ? (
              <img src={selectedRecord.employees.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <span>{$ui(getAttendanceEmployeeInitials(selectedRecord.employees))}</span>
            )}
          </div>
          <div className="min-w-0 flex flex-col justify-center">
            <h4 className="font-extrabold text-foreground text-sm leading-snug">
              {$ui(getAttendanceEmployeeName(selectedRecord.employees))}
            </h4>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              {(() => {
                const rawBio = selectedRecord.employees.biometric_user_id || selectedRecord.employees.employee_code;
                const bName = Array.isArray(selectedRecord.employees.branches)
                  ? selectedRecord.employees.branches[0]?.name
                  : (selectedRecord.employees.branches?.name || selectedRecord.work_location?.name || "");
                const bioId = formatBiometricId(rawBio, bName);
                if (!bioId) return null;
                return (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-muted text-foreground border border-border shrink-0"
                    title={$ui("Biometric ID: {{value0}}", { value0: (bioId) })}
                  >
                    <i className="ri-fingerprint-line text-[10.5px] text-primary" />
                    <span>{bioId}</span>
                  </span>
                );
              })()}
              <span className="text-xs text-muted-foreground font-medium">{selectedRecord.employees.role}</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {selectedRecord.employees.division ? $ui("{{value0}} •", { value0: (selectedRecord.employees.division) }) : ""}{selectedRecord.employees.department}
            </p>
          </div>
        </div>
      )}

      {/* Status Badge */}
      <div>
        <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Attendance Status")}</span>
        <div className="flex items-center gap-2 flex-wrap">
          {cfg.label !== "Present" && (
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${cfg.bg} ${cfg.text} border ${cfg.border}`}>
              <i className={cfg.icon} />
              {$ui(cfg.label)}
            </span>
          )}
        </div>
      </div>

      {/* Check In / Out Time Matrix */}
      {(() => {
        const isTR = Boolean(selectedRecord.notes?.includes("[Time Request]"));
        const isRej = isTR && Boolean(
          selectedRecord.notes?.toLowerCase().includes("reject") ||
          (selectedRecord.status === "absent" && selectedRecord.notes?.toLowerCase().includes("reject"))
        );
        const isLate = isTR && (selectedRecord.status === "late" || Boolean(selectedRecord.late_minutes && selectedRecord.late_minutes > 0));
        const isLateOrRej = isLate || isRej;

        return (
          <div className={`grid grid-cols-2 gap-3.5 p-2 rounded-2xl transition-all ${
            isTR
              ? isRej
                ? "border border-red-500 bg-red-50/30 dark:bg-red-950/20 shadow-2xs"
                : isLate
                  ? "border border-orange-500 bg-orange-50/30 dark:bg-orange-950/20 shadow-2xs"
                  : "border border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20 shadow-2xs"
              : ""
          }`}>
            {isTR && (
              <div className="col-span-2 flex items-center justify-between px-1">
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold text-white shadow-2xs ${
                  isRej
                    ? "bg-red-600 dark:bg-red-700"
                    : isLate
                      ? "bg-orange-500 dark:bg-orange-600"
                      : "bg-emerald-600 dark:bg-emerald-700"
                }`}>
                  <i className={`${isRej ? "ri-close-circle-line" : "ri-history-line"} text-[10px]`} />
                  {isRej ? $ui("Time Request Rejected") : $ui("Time Request Adjusted Punch")}
                </span>
              </div>
            )}
            <div className="p-4 bg-muted rounded-2xl border border-border">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Check In")}</span>
              <p className="text-lg font-black text-foreground mt-1">{formatTime(selectedRecord.clock_in)}</p>
            </div>
            <div className="p-4 bg-muted rounded-2xl border border-border">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Check Out")}</span>
              <p className="text-lg font-black text-foreground mt-1">{formatTime(selectedRecord.clock_out)}</p>
              <OutsideCheckoutChip record={selectedRecord} />
            </div>
          </div>
        );
      })()}

      {/* Hours Summary Card */}
      <div className="p-4 bg-primary/5 border border-primary/15 rounded-2xl flex items-center justify-between">
        <div>
          <span className="text-[10px] font-bold text-primary uppercase tracking-wider block">{$ui("Shift Total Duration")}</span>
          <p className="text-xl font-black text-primary mt-0.5">
            {selectedRecord.hours_worked && selectedRecord.hours_worked > 0
              ? $ui("{{value0}}h", { value0: (selectedRecord.hours_worked) })
              : calcHours(selectedRecord.clock_in, selectedRecord.clock_out)}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
          <i className="ri-hourglass-2-line text-lg" />
        </div>
      </div>

      {/* Work Site Card */}
      {selectedRecord.work_location?.name && (
        <div className={`p-4 rounded-2xl border flex items-center gap-3 ${isVisiting ? "bg-amber-50 border-amber-200" : "bg-emerald-50 border-emerald-200"}`}>
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isVisiting ? "bg-amber-100 text-amber-600" : "bg-emerald-100 text-emerald-600"}`}>
            <i className="ri-building-2-line text-base" />
          </div>
          <div>
            <span className={`text-[10px] font-bold uppercase tracking-wider block ${isVisiting ? "text-amber-500" : "text-emerald-600"}`}>
              {isVisiting ? $ui("Visiting Site") : $ui("Work Site")}
            </span>
            <p className={`text-sm font-extrabold ${isVisiting ? "text-amber-800" : "text-emerald-800"}`}>
              {selectedRecord.work_location.name}
            </p>
          </div>
        </div>
      )}

      {/* Time Request Audit Banner */}
      {selectedRecord.notes?.includes("[Time Request]") && (
        <div
          onClick={() => {
            const url = new URL(window.location.href);
            url.searchParams.set("view", "time-requests");
            url.searchParams.delete("tab");
            window.history.pushState({}, "", url.toString());
            window.dispatchEvent(new CustomEvent("navigate-attendance-view", { detail: "time-requests" }));
            window.dispatchEvent(new PopStateEvent("popstate"));
          }}
          className="p-4 bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-start gap-3 cursor-pointer transition-colors group"
          title={$ui("Click to open Time Requests page")}
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <i className="ri-history-line text-lg" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">{$ui("Time Request Approved & Synced")}</span>
              <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-0.5">{$ui("View list")}<i className="ri-arrow-right-s-line" />
              </span>
            </div>
            <p className="text-xs text-emerald-900 font-medium mt-0.5 leading-relaxed">
              {$ui(selectedRecord.notes.replace(/^\[Time Request\]\s*/, ""))}
            </p>
          </div>
        </div>
      )}

      {/* Notes */}
      {selectedRecord.notes && !selectedRecord.notes.startsWith("[Time Request]") && (
        <div className="p-4 bg-muted rounded-2xl border border-border">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Supervisor Notes")}</span>
          <p className="text-xs text-foreground leading-relaxed italic">"{selectedRecord.notes}"</p>
        </div>
      )}
    </div>
  );
});
