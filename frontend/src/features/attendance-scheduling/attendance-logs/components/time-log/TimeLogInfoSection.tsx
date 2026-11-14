import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useId } from "react";
import type { WorkLocation } from "../../types";
import { TimeLogStatusSection } from "./TimeLogStatusSection";

interface TimeLogInfoSectionProps {
  date: string; setDate: (date: string) => void;
  hour: string; setHour: (hour: string) => void;
  minute: string; setMinute: (minute: string) => void;
  period: "AM" | "PM"; setPeriod: (period: "AM" | "PM") => void;
  logType: "in" | "out"; setLogType: (type: "in" | "out") => void;
  remark: string; setRemark: (remark: string) => void;
  handleHourBlur: () => void; handleMinuteBlur: () => void;
  workStartTime?: string; setWorkStartTime?: (v: string) => void;
  graceMinutes?: number; statusMode?: "auto" | "ontime" | "late";
  setStatusMode?: (m: "auto" | "ontime" | "late") => void;
  liveEvaluation?: {
    isLate: boolean; calcLateMin: number;
    effectiveStatus: "ontime" | "late"; effectiveLateMinutes: number;
  };
  existingRecord?: { clock_in?: string | null; clock_out?: string | null; status?: string | null; notes?: string | null } | null;
  employeeBranchName?: string | null;
  sites?: WorkLocation[];
  logSiteId?: string;
  setLogSiteId?: (id: string) => void;
  refreshingSites?: boolean;
  handleRefreshSites?: () => void;
}

function formatClock12(time24?: string | null): string {
  if (!time24) return "";
  const [h, m] = time24.slice(0, 5).split(":").map(Number);
  if (Number.isNaN(h)) return time24;
  return `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

export const TimeLogInfoSection = memo(function TimeLogInfoSection({
  date, setDate, hour, setHour, minute, setMinute, period, setPeriod,
  logType, setLogType, remark, setRemark, handleHourBlur, handleMinuteBlur,
  workStartTime = "09:00", setWorkStartTime, graceMinutes = 15,
  statusMode = "auto", setStatusMode, liveEvaluation, existingRecord,
  employeeBranchName, sites = [], logSiteId = "", setLogSiteId,
  refreshingSites = false, handleRefreshSites,
}: TimeLogInfoSectionProps) {
  const $ui = useAppUiText();
  const id = useId();
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-border shadow-2xs space-y-5">
      <div className="flex items-center gap-2 pb-3 border-b border-border">
        <span className="w-6 h-6 rounded-lg bg-primary/10 text-primary dark:text-sky-400 flex items-center justify-center text-xs">
          <i className="ri-time-line font-bold" />
        </span>
        <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Time Log Info")}</h3>
      </div>

      <div className="space-y-4.5">
        {/* Existing Record Indicator */}
        {existingRecord && (
          <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/60 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs font-bold text-primary dark:text-sky-300">
                <i className="ri-information-fill text-sm" />
                <span>{$ui("Existing Attendance Record Found for")}{" "}{date}</span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-primary dark:text-sky-300">
                {existingRecord.clock_out ? $ui("Punch Complete") : $ui("Clocked In (Still Working)")}
              </span>
            </div>
            <div className="text-[11px] text-foreground flex items-center gap-3 flex-wrap">
              {existingRecord.clock_in && (
                <span><strong>{$ui("Check In:")}</strong> {$ui(formatClock12(existingRecord.clock_in))} ({existingRecord.status === "ontime" ? $ui("On Time") : $ui("Late")})</span>
              )}
              {existingRecord.clock_out && (
                <span><strong>{$ui("Check Out:")}</strong> {$ui(formatClock12(existingRecord.clock_out))}</span>
              )}
              {existingRecord.notes && (
                <span><strong>{$ui("Note:")}</strong> {existingRecord.notes}</span>
              )}
            </div>
          </div>
        )}

        {/* Row 1: Date & Work Site */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor={`${id}-date`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Date")}<span className="text-rose-500">*</span>
            </label>
            <input
              id={`${id}-date`}
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer transition-all shadow-2xs"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor={`${id}-site`} className="block text-xs font-bold text-foreground">{$ui("Work Site")}</label>
              {handleRefreshSites && (
                <button
                  type="button"
                  onClick={handleRefreshSites}
                  disabled={refreshingSites}
                  className="text-[11px] text-muted-foreground hover:text-primary dark:hover:text-sky-400 flex items-center gap-1 cursor-pointer transition-colors"
                  title={$ui("Reload sites from server")}
                >
                  <i className={`ri-refresh-line text-xs ${refreshingSites ? "animate-spin text-primary" : ""}`} />
                  <span>{$ui("Refresh")}</span>
                </button>
              )}
            </div>
            <div className="relative">
              <select
                id={`${id}-site`}
                value={logSiteId}
                onChange={(e) => setLogSiteId?.(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer appearance-none transition-all pr-8 shadow-2xs"
              >
                <option value="">{$ui("Main Office")}{" "}{employeeBranchName ? $ui("({{value0}})", { value0: (employeeBranchName) }) : ""}</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.is_default ? $ui("(Default Site)") : ""}
                  </option>
                ))}
              </select>
              <i className="ri-arrow-down-s-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Row 2: Time & Punch Type */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <fieldset>
            <legend className="block text-xs font-bold text-foreground mb-1.5">{$ui("Punch Time")}<span className="text-rose-500">*</span>
            </legend>
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-muted border border-border rounded-xl px-2 py-1 shadow-2xs">
                <input
                  aria-label={$ui("Punch hour")}
                  type="text"
                  maxLength={2}
                  value={hour}
                  onChange={(e) => setHour(e.target.value.replace(/\D/g, ""))}
                  onBlur={handleHourBlur}
                  className="w-10 py-1 text-center font-mono text-sm font-black text-foreground bg-transparent focus:outline-none"
                  title={$ui("Hours (01 - 12)")}
                />
                <span className="text-muted-foreground font-bold px-0.5">:</span>
                <input
                  aria-label={$ui("Punch minute")}
                  type="text"
                  maxLength={2}
                  value={minute}
                  onChange={(e) => setMinute(e.target.value.replace(/\D/g, ""))}
                  onBlur={handleMinuteBlur}
                  className="w-10 py-1 text-center font-mono text-sm font-black text-foreground bg-transparent focus:outline-none"
                  title={$ui("Minutes (00 - 59)")}
                />
              </div>

              <div className="inline-flex bg-muted p-1 rounded-xl border border-border">
                <button
                  type="button"
                  aria-pressed={period === "AM"}
                  onClick={() => setPeriod("AM")}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    period === "AM"
                      ? "bg-white text-primary dark:text-sky-400 shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  AM
                </button>
                <button
                  type="button"
                  aria-pressed={period === "PM"}
                  onClick={() => setPeriod("PM")}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    period === "PM"
                      ? "bg-white text-primary dark:text-sky-400 shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  PM
                </button>
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend className="block text-xs font-bold text-foreground mb-1.5">{$ui("Punch Type")}<span className="text-rose-500">*</span>
            </legend>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={logType === "in"}
                onClick={() => setLogType("in")}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  logType === "in"
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 shadow-2xs"
                    : "bg-white border-border text-muted-foreground hover:bg-accent"
                }`}
              >
                <i className="ri-login-circle-line text-sm text-emerald-500" />{$ui("Time In (Check In)")}</button>
              <button
                type="button"
                aria-pressed={logType === "out"}
                onClick={() => setLogType("out")}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  logType === "out"
                    ? "bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 shadow-2xs"
                    : "bg-white border-border text-muted-foreground hover:bg-accent"
                }`}
              >
                <i className="ri-logout-circle-r-line text-sm text-sky-500" />{$ui("Time Out (Check Out)")}</button>
            </div>
          </fieldset>
        </div>

        <TimeLogStatusSection logType={logType} liveEvaluation={liveEvaluation} workStartTime={workStartTime} setWorkStartTime={setWorkStartTime} graceMinutes={graceMinutes} statusMode={statusMode} setStatusMode={setStatusMode} />

        {/* Remark */}
        <div>
          <label htmlFor={`${id}-remark`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Remark")}</label>
          <textarea
            id={`${id}-remark`}
            rows={3}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder={$ui("Enter optional notes, reason, or remark...")}
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary transition-all resize-y shadow-2xs"
          />
        </div>
      </div>
    </div>
  );
});
