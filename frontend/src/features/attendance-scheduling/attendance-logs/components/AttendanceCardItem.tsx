import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord } from "../types";
import { STATUS_CONFIG, calcHours } from "../constants";
import { AttendanceCardPunches } from "./AttendanceCardPunches";
import { formatBiometricId } from "@/lib/biometricUtils";
import type { Holiday } from "@/features/leave-holidays";
import { getAttendanceEmployeeName, getAttendanceEmployeeInitials } from "../utils/employeeNameUtils";
import { isPersistedAttendanceRecordId } from "../utils/attendanceRecordUtils";
import { parseAttendanceNote } from "@/features/self-service/components/attendance/attendanceNote";
import { outsideCheckoutDetails } from "../outsideCheckoutDetails";
import { onLeaveLabel } from "../services/attendanceLeaveService";

interface AttendanceCardItemProps {
  record: AttendanceRecord;
  holiday?: Holiday;
  todayYMD: string;
  canManage: boolean;
  isFourPunchMode?: boolean;
  onSelectRecord: (record: AttendanceRecord) => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
  onLogTimeForEmployee?: (employeeId: string) => void;
}

function isWithin24Hours(dateStr?: string): boolean {
  if (!dateStr) return false;
  const d = new Date(`${dateStr}T00:00:00`);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  return diffMs >= -86400000 && diffMs <= 86400000;
}

export const AttendanceCardItem = memo(function AttendanceCardItem({
  record: r,
  holiday,
  todayYMD,
  canManage,
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onLogTimeForEmployee,
}: AttendanceCardItemProps) {
  const $ui = useAppUiText();
  let cfg = STATUS_CONFIG[r.status] || STATUS_CONFIG.ontime || STATUS_CONFIG.present;
  let badgeLabel = cfg.label;
  const leave = r.leave ?? null;
  const isSundayDate = new Date(`${r.date}T00:00:00`).getDay() === 0;
  // Calendar rows for rest days carry status "holiday"; only a real holiday counts as Holiday.
  // An unscheduled Sunday is a rest day; a scheduled one still needs punches.
  const isDayOff = !holiday && !r.clock_in && !r.clock_out &&
    (r.status === "holiday" || (isSundayDate && !r.shift_name));

  // Leave outranks every absence heuristic below: a cleared day is not "No Clock in".
  if (leave) {
    cfg = STATUS_CONFIG.leave;
    badgeLabel = onLeaveLabel(leave);
  } else if (holiday) {
    cfg = STATUS_CONFIG.holiday;
    badgeLabel = r.clock_in ? "Holiday Work (2.0x OT)" : `Holiday · ${holiday.name}`;
  } else if (r.status === "late" || (r.late_minutes != null && r.late_minutes > 0)) {
    cfg = STATUS_CONFIG.late;
    badgeLabel = r.late_minutes ? `Late (${r.late_minutes}m)` : "Late Arrival";
  } else if ((r.status === "early" || (r.early_leave_minutes != null && r.early_leave_minutes > 0)) && r.clock_out) {
    cfg = STATUS_CONFIG.early;
    badgeLabel = r.early_leave_minutes ? `Early Leave (${r.early_leave_minutes}m)` : "Early Check Out";
  } else if (isDayOff) {
    cfg = STATUS_CONFIG.holiday;
    badgeLabel = "Day Off";
  } else if (!r.clock_in && !r.clock_out && !holiday) {
    cfg = STATUS_CONFIG.absent;
    badgeLabel = r.date > todayYMD ? "Scheduled" : "No Clock in / No Clock Out";
  } else if (!r.clock_in && r.clock_out && outsideCheckoutDetails(r)) {
    // Checked out away from the office without a check-in: the day is accounted for.
    cfg = STATUS_CONFIG.ontime;
    badgeLabel = "Outside Checkout";
  } else if (!r.clock_in && r.clock_out) {
    cfg = STATUS_CONFIG.absent;
    badgeLabel = "No Clock in";
  } else if (r.clock_in && !r.clock_out && r.date < todayYMD) {
    cfg = STATUS_CONFIG.absent;
    badgeLabel = "No Clock Out";
  }
  const remainderAfterBadge = r.notes.replace(/^\[(?:Time Log|Time Request)\]\s*/, "");
  const cleanedNote = parseAttendanceNote(remainderAfterBadge, r.late_minutes > 0);
  const displayNote = cleanedNote ? [cleanedNote.late, cleanedNote.early, cleanedNote.note].filter(Boolean).join(" · ") : null;

  const emp = r.employees;
  const isWorkingNow = r.clock_in && !r.clock_out && r.date === todayYMD;
  if (isWorkingNow) {
    cfg = STATUS_CONFIG.working;
    badgeLabel = STATUS_CONFIG.working.label;
  }
  const isDeletableToday = canManage && isPersistedAttendanceRecordId(r.id) && isWithin24Hours(r.date);

  return (
    <div
      onClick={() => onSelectRecord(r)}
      className="bg-white rounded-3xl p-5 border border-border shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-[#17254E] text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden shadow-xs">
              {emp?.avatar_url ? <img src={emp.avatar_url} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" /> : <span>{$ui(getAttendanceEmployeeInitials(emp))}</span>}
            </div>
            <div className="min-w-0">
              <h4 className="font-extrabold text-foreground group-hover:text-primary dark:group-hover:text-sky-400 transition-colors text-sm truncate">
                {emp ? getAttendanceEmployeeName(emp) : "—"}
              </h4>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[11px] text-muted-foreground font-medium truncate max-w-[120px]">
                  {emp?.role || $ui("Team Member")}
                </span>
                {(() => {
                  const rawBio = emp?.biometric_user_id || emp?.employee_code;
                  const bName = Array.isArray(emp?.branches) ? emp.branches[0]?.name : (emp?.branches?.name || "");
                  const bioId = formatBiometricId(rawBio, bName);
                  if (!bioId) return null;
                  return (
                    <>
                      <span className="text-gray-300 dark:text-foreground text-[10px]">·</span>
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-primary/10 text-primary dark:bg-sky-950 dark:text-sky-300 border border-primary/20 shrink-0"
                        title={$ui("Biometric ID: {{value0}}", { value0: (bioId) })}
                      >
                        <i className="ri-fingerprint-line text-[10px]" />
                        {bioId}
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0 max-w-[60%]">
            {r.date <= todayYMD && badgeLabel !== "Present" && (
              <span
                className={`inline-flex max-w-full items-center gap-1 px-2.5 py-1 rounded-[4px] text-[10px] font-bold ${cfg.bg} ${cfg.text} border ${cfg.border}`}
                title={leave ? badgeLabel : undefined}
              >
                <i className={`${cfg.icon} shrink-0`} />
                <span className={leave ? "truncate max-w-[180px]" : undefined}>
                  {leave ? badgeLabel : $ui(badgeLabel)}
                </span>
              </span>
            )}
          </div>
        </div>

        <AttendanceCardPunches record={r} isWorkingNow={Boolean(isWorkingNow)} />

        <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-semibold text-foreground bg-muted px-2 py-0.5 rounded text-[10px]">
              {emp?.department || $ui("General")}
            </span>
            {emp?.branches?.name && (
              <span className="text-muted-foreground text-[10px] font-medium truncate max-w-[120px]" title={emp.branches.name}>
                {emp.branches.name}
              </span>
            )}
          </div>
          <span className={`font-bold text-[10px] shrink-0 ${r.work_location_id !== emp?.default_work_location_id && emp?.default_work_location_id ? "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200/60 dark:border-amber-800/60 px-1.5 py-0.5 rounded" : "text-foreground bg-muted px-1.5 py-0.5 rounded border border-border"}`}>
            <i className="ri-building-line text-[9px] mr-1" />
            {r.work_location?.name || $ui("Main Office")}
          </span>
        </div>

        {displayNote && (
          <div className="text-xs bg-muted p-2 rounded-xl border border-border mb-2 truncate" title={displayNote}>
            {r.notes.startsWith("[Time Log]") ? (
              <span className="inline-flex items-center gap-1.5 text-[11px]">
                <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-sky-300 font-bold text-[9px] border border-blue-200/60 dark:border-blue-800/60 uppercase shrink-0">{$ui("Time Log")}</span>
                <span className="truncate text-foreground">
                  {$ui(r.notes.replace(/^\[Time Log\]\s*/, ""))}
                </span>
              </span>
            ) : r.notes.includes("[Time Request]") ? (
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  const url = new URL(window.location.href);
                  url.searchParams.set("view", "time-requests");
                  window.history.pushState({}, "", url.toString());
                  window.dispatchEvent(new PopStateEvent("popstate"));
                }}
                className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer group/tr hover:opacity-90"
                title={$ui("Click to view Time Requests list")}
              >
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold text-[9px] border border-emerald-200/60 dark:border-emerald-800/60 uppercase shrink-0 flex items-center gap-1 group-hover/tr:bg-emerald-100">
                  <i className="ri-history-line text-[10px]" />{$ui("Time Request")}</span>
                <span className="truncate text-foreground">
                  {$ui(r.notes.replace(/^\[Time Request\]\s*/, ""))}
                </span>
              </span>
            ) : (
              <span className="text-muted-foreground italic">"{displayNote}"</span>
            )}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-border flex items-center justify-between text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2">
          <span className="font-black text-primary dark:text-sky-400">
            {r.hours_worked && r.hours_worked > 0 ? $ui("{{value0}}h", { value0: (r.hours_worked) }) : calcHours(r.clock_in, r.clock_out)}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {$ui(new Date(r.date + "T00:00:00").toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" }))}
          </span>
        </div>

        {canManage && (
          <div className="flex items-center gap-1">
            {onLogTimeForEmployee && (
              <button
                type="button"
                onClick={() => onLogTimeForEmployee(r.employee_id)}
                className="w-7 h-7 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center justify-center text-muted-foreground hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                title={$ui("Create Time Log for {{value0}}", { value0: (emp ? getAttendanceEmployeeName(emp) : "this employee") })}
              ><i className="ri-time-line text-xs" /></button>
            )}
            <button
              type="button"
              onClick={() => onEditRecord(r)}
              className="w-7 h-7 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-primary dark:hover:text-sky-400 transition-colors cursor-pointer"
            ><i className="ri-edit-line text-xs" /></button>
            {isDeletableToday && (
              <button
                type="button"
                onClick={() => onDeleteRecord(r.id)}
                className="w-7 h-7 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                title={$ui("Delete today's record to allow employee to check in/out again")}
              ><i className="ri-delete-bin-line text-xs" /></button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
