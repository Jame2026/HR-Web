import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { useBranchScope } from "@/context/BranchContext";
import type { ManagedShift } from "@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types";
import type { ScheduleTemplateDayAssignment } from "./types";

type EditableScheduleTotal = number | "";

interface TemplateInfoCardProps {
  title: string;
  setTitle: (v: string) => void;
  siteName: string;
  setSiteName: (name: string) => void;
  setSiteId: (id: string) => void;
  effectiveFrom: string;
  setEffectiveFrom: (value: string) => void;
  effectiveTo: string;
  setEffectiveTo: (value: string) => void;
  days: ScheduleTemplateDayAssignment;
  setDays: React.Dispatch<React.SetStateAction<ScheduleTemplateDayAssignment>>;
  dayOffWeekend: EditableScheduleTotal;
  setDayOffWeekend: (value: EditableScheduleTotal) => void;
  workingDays: EditableScheduleTotal;
  setWorkingDays: (value: EditableScheduleTotal) => void;
  onResetTotals: () => void;
  remark: string;
  setRemark: (v: string) => void;
  availableShifts: ManagedShift[];
  onCopyMonToWeekdays: () => void;
  onSetWeekendOff: () => void;
}

const DAY_FIELDS: Array<{ key: keyof ScheduleTemplateDayAssignment; label: string }> = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

function monthRange(offsetMonths: number): { from: string; to: string } {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offsetMonths, 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offsetMonths + 1, 0));
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
}

export const TemplateInfoCard = memo(function TemplateInfoCard({
  title,
  setTitle,
  siteName,
  setSiteName,
  setSiteId,
  effectiveFrom,
  setEffectiveFrom,
  effectiveTo,
  setEffectiveTo,
  days,
  setDays,
  dayOffWeekend,
  setDayOffWeekend,
  workingDays,
  setWorkingDays,
  onResetTotals,
  remark,
  setRemark,
  availableShifts,
  onCopyMonToWeekdays,
  onSetWeekendOff,
}: TemplateInfoCardProps) {
  const $ui = useAppUiText();
  const { visibleBranches } = useBranchScope();

  const updateDay = (dayKey: keyof ScheduleTemplateDayAssignment, value: string) => {
    setDays((prev) => ({ ...prev, [dayKey]: value }));
  };

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-border shadow-2xs space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <h3 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
          <i className="ri-calendar-schedule-line text-base text-primary dark:text-sky-400" />{$ui("Schedule Template Info")}</h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCopyMonToWeekdays}
            className="text-[11px] font-bold text-primary dark:text-sky-400 hover:underline cursor-pointer"
          >{$ui("Copy Mon &rarr; Fri")}</button>
          <span className="text-gray-300">|</span>
          <button
            type="button"
            onClick={onSetWeekendOff}
            className="text-[11px] font-bold text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
          >{$ui("Set Sat & Sun OFF")}</button>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-foreground mb-1.5">{$ui("Title")}<span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder={$ui("e.g. Audit Shift HQ10 - 07:00PM - 04:00AM (26 Days)")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary shadow-2xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-foreground mb-1.5">{$ui("Site / Business Unit (BU)")}</label>
          <div className="relative flex items-center gap-2">
            <select
              value={siteName}
              onChange={(e) => {
                const sel = e.target.value;
                setSiteName(sel);
                const match = visibleBranches.find((b) => b.name === sel);
                setSiteId(match?.id || "");
              }}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer appearance-none pr-8 shadow-2xs"
            >
              <option value="All">{$ui("All Sites / BUs")}</option>
              {visibleBranches.map((b) => (
                <option key={b.id} value={b.name}>
                  {b.is_site ? $ui("↳ {{value0}} (Site)", { value0: (b.name) }) : b.name}
                </option>
              ))}
            </select>
            <i className="ri-arrow-down-s-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 pt-2">
          {DAY_FIELDS.map((day) => {
            const val = days[day.key] || "";
            return (
              <div key={day.key}>
                <label className="block text-xs font-bold text-foreground mb-1.5">
                  {$ui(day.label)} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={val}
                    onChange={(e) => updateDay(day.key, e.target.value)}
                    className="w-full px-2.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer appearance-none pr-7 shadow-2xs"
                  >
                    <option value="">{$ui("Select")}</option>
                    <option value="OFF">{$ui("OFF")}</option>
                    {availableShifts.map((s) => (
                      <option key={s.id} value={s.code || s.name}>
                        {s.code ? $ui("{{value0}} - {{value1}}", { value0: (s.code), value1: (s.name) }) : s.name}
                      </option>
                    ))}
                    {val && val !== "OFF" && !availableShifts.some((s) => (s.code || s.name) === val) && (
                      <option value={val}>{val}</option>
                    )}
                  </select>
                  <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-muted/40 p-3.5">
          <div>
            <label htmlFor="schedule-day-off-weekend" className="block text-xs font-bold text-foreground mb-1.5">
              {$ui("Day Off/Weekend")} <span className="text-rose-500">*</span>
            </label>
            <input
              id="schedule-day-off-weekend"
              type="number"
              min="0"
              step="0.5"
              required
              value={dayOffWeekend}
              onChange={(e) => setDayOffWeekend(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full px-3.5 py-2.5 bg-white border border-border rounded-xl text-xs font-bold text-center text-foreground focus:outline-none focus:border-primary shadow-2xs"
            />
          </div>

          <div>
            <label htmlFor="schedule-working-days" className="block text-xs font-bold text-foreground mb-1.5">
              {$ui("Working Days")} <span className="text-rose-500">*</span>
            </label>
            <input
              id="schedule-working-days"
              type="number"
              min="0"
              step="0.5"
              required
              value={workingDays}
              onChange={(e) => setWorkingDays(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full px-3.5 py-2.5 bg-white border border-border rounded-xl text-xs font-bold text-center text-foreground focus:outline-none focus:border-primary shadow-2xs"
            />
          </div>

          <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-border pt-3">
            <p className="text-[11px] text-muted-foreground">
              {$ui("Enter custom totals for this template. Half days such as 5.5 are supported.")}
            </p>
            <button
              type="button"
              onClick={onResetTotals}
              className="text-[11px] font-bold text-primary hover:underline cursor-pointer self-start sm:self-auto"
            >
              {$ui("Reset from weekly schedule")}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-muted/40 p-3.5">
          <div>
            <label htmlFor="schedule-effective-from" className="block text-xs font-bold text-foreground mb-1.5">
              {$ui("Effective From")}
            </label>
            <input
              id="schedule-effective-from"
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none focus:border-primary shadow-2xs"
            />
          </div>

          <div>
            <label htmlFor="schedule-effective-to" className="block text-xs font-bold text-foreground mb-1.5">
              {$ui("Effective To")}
            </label>
            <input
              id="schedule-effective-to"
              type="date"
              min={effectiveFrom || undefined}
              value={effectiveTo}
              onChange={(e) => setEffectiveTo(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-border rounded-xl text-xs font-semibold text-foreground focus:outline-none focus:border-primary shadow-2xs"
            />
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center gap-2 border-t border-border pt-2.5">
            <button
              type="button"
              onClick={() => {
                const range = monthRange(0);
                setEffectiveFrom(range.from);
                setEffectiveTo(range.to);
              }}
              className="px-2.5 py-1 rounded-lg border border-border bg-white text-[11px] font-bold text-foreground hover:bg-accent cursor-pointer"
            >
              {$ui("This Month")}
            </button>
            <button
              type="button"
              onClick={() => {
                const range = monthRange(1);
                setEffectiveFrom(range.from);
                setEffectiveTo(range.to);
              }}
              className="px-2.5 py-1 rounded-lg border border-border bg-white text-[11px] font-bold text-foreground hover:bg-accent cursor-pointer"
            >
              {$ui("Next Month")}
            </button>
            <button
              type="button"
              onClick={() => {
                setEffectiveFrom(new Date().toISOString().slice(0, 10));
                setEffectiveTo("");
              }}
              className="px-2.5 py-1 rounded-lg border border-border bg-white text-[11px] font-bold text-foreground hover:bg-accent cursor-pointer"
            >
              {$ui("Ongoing")}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-foreground mb-1.5">{$ui("Remark")}</label>
          <textarea
            rows={2}
            placeholder={$ui("Enter optional remark or shift scan rules (e.g. Schedule Scan Break 4 times per day)...")}
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary shadow-2xs resize-none"
          />
        </div>
      </div>
    </div>
  );
});
