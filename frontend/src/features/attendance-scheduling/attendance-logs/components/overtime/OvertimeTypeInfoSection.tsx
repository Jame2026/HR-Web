import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useId } from "react";
import { OVERTIME_TYPES } from "../../types/overtimeTypes";

interface OvertimeTypeInfoSectionProps {
  overtimeType: string;
  setOvertimeType: (v: string) => void;
  fromDate: string;
  setFromDate: (v: string) => void;
  toDate: string;
  setToDate: (v: string) => void;
  inHour: string;
  setInHour: (v: string) => void;
  inMinute: string;
  setInMinute: (v: string) => void;
  inPeriod: "AM" | "PM";
  setInPeriod: (v: "AM" | "PM") => void;
  outHour: string;
  setOutHour: (v: string) => void;
  outMinute: string;
  setOutMinute: (v: string) => void;
  outPeriod: "AM" | "PM";
  setOutPeriod: (v: "AM" | "PM") => void;
  breakMinutes: number;
  setBreakMinutes: (v: number) => void;
  calculatedHours: number;
  reason: string;
  setReason: (v: string) => void;
  remark: string;
  setRemark: (v: string) => void;
}

export const OvertimeTypeInfoSection = memo(function OvertimeTypeInfoSection({
  overtimeType, setOvertimeType, fromDate, setFromDate, toDate, setToDate,
  inHour, setInHour, inMinute, setInMinute, inPeriod, setInPeriod,
  outHour, setOutHour, outMinute, setOutMinute, outPeriod, setOutPeriod,
  breakMinutes, setBreakMinutes, calculatedHours, reason, setReason, remark, setRemark,
}: OvertimeTypeInfoSectionProps) {
  const $ui = useAppUiText();
  const id = useId();
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-border shadow-2xs space-y-5">
      <div className="flex items-center gap-2 pb-2.5 border-b border-border">
        <span className="w-6 h-6 rounded-lg bg-primary/10 text-primary dark:text-sky-400 flex items-center justify-center text-xs">
          <i className="ri-time-line font-bold" />
        </span>
        <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Overtime Schedule & Details")}</h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4.5">
        {/* Overtime Type */}
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-type`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Overtime Type")}<span className="text-rose-500">*</span>
          </label>
          <select id={`${id}-type`}
            value={overtimeType}
            onChange={(e) => setOvertimeType(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer transition-all"
          >
            {OVERTIME_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {/* From Date */}
        <div>
          <label htmlFor={`${id}-from`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("From Date")}<span className="text-rose-500">*</span>
          </label>
          <input id={`${id}-from`}
            type="date"
            required
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer transition-all"
          />
        </div>

        {/* To Date */}
        <div>
          <label htmlFor={`${id}-to`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("To Date")}<span className="text-rose-500">*</span>
          </label>
          <input id={`${id}-to`}
            type="date"
            required
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer transition-all"
          />
        </div>

        {/* Time In */}
        <fieldset>
          <legend className="block text-xs font-bold text-foreground mb-1.5">{$ui("Time In")}<span className="text-rose-500">*</span>
          </legend>
          <div className="flex items-center gap-2">
            <div className="flex items-center flex-1 bg-muted border border-border rounded-xl px-3 py-1.5">
              <input aria-label={$ui("Time in hour")}
                type="text" maxLength={2} value={inHour}
                onChange={(e) => setInHour(e.target.value.replace(/\D/g, ""))}
                className="w-full py-0.5 text-center font-mono text-xs font-black text-foreground bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              />
              <span className="text-muted-foreground font-bold px-1">:</span>
              <input aria-label={$ui("Time in minute")}
                type="text" maxLength={2} value={inMinute}
                onChange={(e) => setInMinute(e.target.value.replace(/\D/g, ""))}
                className="w-full py-0.5 text-center font-mono text-xs font-black text-foreground bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              />
            </div>
            <div className="inline-flex bg-muted p-0.5 rounded-xl border border-border shrink-0">
              <button
                type="button" onClick={() => setInPeriod("AM")}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${inPeriod === "AM" ? "bg-white text-primary dark:text-sky-400 shadow-xs" : "text-muted-foreground"}`}
              >AM</button>
              <button
                type="button" onClick={() => setInPeriod("PM")}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${inPeriod === "PM" ? "bg-white text-primary dark:text-sky-400 shadow-xs" : "text-muted-foreground"}`}
              >PM</button>
            </div>
          </div>
        </fieldset>

        {/* Time Out */}
        <fieldset>
          <legend className="block text-xs font-bold text-foreground mb-1.5">{$ui("Time Out")}<span className="text-rose-500">*</span>
          </legend>
          <div className="flex items-center gap-2">
            <div className="flex items-center flex-1 bg-muted border border-border rounded-xl px-3 py-1.5">
              <input aria-label={$ui("Time out hour")}
                type="text" maxLength={2} value={outHour}
                onChange={(e) => setOutHour(e.target.value.replace(/\D/g, ""))}
                className="w-full py-0.5 text-center font-mono text-xs font-black text-foreground bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 rounded"
              />
              <span className="text-muted-foreground font-bold px-1">:</span>
              <input aria-label={$ui("Time out minute")}
                type="text" maxLength={2} value={outMinute}
                onChange={(e) => setOutMinute(e.target.value.replace(/\D/g, ""))}
                className="w-full py-0.5 text-center font-mono text-xs font-black text-foreground bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 rounded"
              />
            </div>
            <div className="inline-flex bg-muted p-0.5 rounded-xl border border-border shrink-0">
              <button
                type="button" onClick={() => setOutPeriod("AM")}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${outPeriod === "AM" ? "bg-white text-primary dark:text-sky-400 shadow-xs" : "text-muted-foreground"}`}
              >AM</button>
              <button
                type="button" onClick={() => setOutPeriod("PM")}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${outPeriod === "PM" ? "bg-white text-primary dark:text-sky-400 shadow-xs" : "text-muted-foreground"}`}
              >PM</button>
            </div>
          </div>
        </fieldset>

        {/* Allow Break Min */}
        <div>
          <label htmlFor={`${id}-break`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Allow Break (Minutes)")}</label>
          <input id={`${id}-break`}
            type="number" min={0} step={5} value={breakMinutes}
            onChange={(e) => setBreakMinutes(Math.max(0, Number.parseInt(e.target.value, 10) || 0))}
            placeholder="0"
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary"
          />
        </div>

        {/* Overtime Period */}
        <div>
          <div className="block text-xs font-bold text-foreground mb-1.5">{$ui("Overtime Period (Calculated)")}</div>
          <div className="w-full px-3.5 py-2.5 bg-primary/5 dark:bg-sky-950/30 border border-primary/20 dark:border-sky-800/40 rounded-xl text-xs font-extrabold text-primary dark:text-sky-300 flex items-center justify-between">
            <span>{calculatedHours}{" "}{$ui("Hours")}</span>
            <i className="ri-time-line text-sm opacity-60" />
          </div>
        </div>

        {/* Reason */}
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-reason`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Reason")}<span className="text-rose-500">*</span>
          </label>
          <textarea id={`${id}-reason`}
            required rows={2} value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder={$ui("Reason for overtime...")}
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary resize-none"
          />
        </div>

        {/* Remark */}
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-remark`} className="block text-xs font-bold text-foreground mb-1.5">{$ui("Remark (Optional)")}</label>
          <textarea id={`${id}-remark`}
            rows={2} value={remark} onChange={(e) => setRemark(e.target.value)}
            placeholder={$ui("Optional remarks...")}
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary resize-none"
          />
        </div>
      </div>
    </div>
  );
});
