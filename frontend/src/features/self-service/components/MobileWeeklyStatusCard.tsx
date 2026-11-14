import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useMemo } from "react";
import type { AttendanceRecord } from "../types";

interface MobileWeeklyStatusCardProps {
  records: AttendanceRecord[];
  isCheckedIn: boolean;
  onViewCalendar: () => void;
}

export function MobileWeeklyStatusCard({ records, isCheckedIn, onViewCalendar }: MobileWeeklyStatusCardProps) {
  const $ui = useAppUiText();
  const dateInfo = useMemo(() => {
    const now = new Date();
    const dayNum = now.getDate();
    const dayOfWeek = now.toLocaleDateString(getUiLocale("en-US"), { weekday: "long" });
    const monthYear = now.toLocaleDateString(getUiLocale("en-US"), { month: "long", year: "numeric" });
    const suffix =
      dayNum % 10 === 1 && dayNum !== 11
        ? "st"
        : dayNum % 10 === 2 && dayNum !== 12
        ? "nd"
        : dayNum % 10 === 3 && dayNum !== 13
        ? "rd"
        : "th";
    return { dayNum, dayOfWeek, monthYear, suffix };
  }, []);

  const currentWeekDays = useMemo(() => {
    const now = new Date();
    const currentDay = now.getDay();
    const distanceToMon = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + distanceToMon);

    const labels = ["M", "T", "W", "Th", "Fr"];
    return labels.map((label, idx) => {
      const dDate = new Date(monday);
      dDate.setDate(monday.getDate() + idx);
      const ymd = dDate.toISOString().slice(0, 10);
      const todayYmd = now.toISOString().slice(0, 10);
      const record = records.find((r) => r.date === ymd);
      const isPast = ymd < todayYmd;
      const isToday = ymd === todayYmd;

      let status: "present" | "absent" | "late" | "upcoming" = "upcoming";
      if (record) {
        status = record.status === "late" ? "late" : record.status === "absent" ? "absent" : "present";
      } else if (isToday) {
        status = isCheckedIn ? "present" : "upcoming";
      } else if (isPast) {
        status = "present";
      }
      return { label, ymd, status };
    });
  }, [records, isCheckedIn]);

  return (
    <div className="bg-white rounded-[24px] p-5 border border-[#E7ECF5] dark:border-white/10 shadow-[0_4px_20px_rgba(37,60,125,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-start gap-2.5">
          <div className="flex items-start leading-none text-primary dark:text-sky-400">
            <span className="text-[32px] font-extrabold tracking-tight">{dateInfo.dayNum}</span>
            <span className="text-xs font-bold -mt-0.5 ml-0.5">{dateInfo.suffix}</span>
          </div>
          <div className="leading-tight pt-0.5">
            <h2 className="text-sm font-bold text-[#14234B] dark:text-white">{dateInfo.dayOfWeek}</h2>
            <p className="text-xs text-[#6B7B9E] dark:text-muted-foreground mt-0.5 font-normal">{dateInfo.monthYear}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewCalendar}
          className="w-8 h-8 rounded-full bg-[#EEF3FA] dark:bg-white/10 text-primary dark:text-sky-300 hover:bg-[#E2ECFA] dark:hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer active:scale-95"
          title={$ui("View full calendar")}
        >
          <i className="ri-arrow-right-s-line text-lg" />
        </button>
      </div>

      <div>
        <p className="text-xs font-semibold text-[#6B7B9E] dark:text-muted-foreground mb-3">{$ui("This week status")}</p>
        <div className="flex items-center justify-between px-1">
          {currentWeekDays.map((day) => (
            <div key={day.ymd} className="flex flex-col items-center gap-2">
              <span className="text-[11px] font-semibold text-[#6B7B9E] dark:text-muted-foreground">{$ui(day.label)}</span>
              {day.status === "present" && (
                <div className="w-7 h-7 rounded-full bg-primary dark:bg-sky-600 text-primary-foreground flex items-center justify-center text-xs font-bold shadow-xs">
                  <i className="ri-check-line text-sm" />
                </div>
              )}
              {day.status === "late" && (
                <div className="w-7 h-7 rounded-full bg-[#3B62AC] dark:bg-blue-500 text-white flex items-center justify-center text-[10px] font-extrabold shadow-xs">
                  L
                </div>
              )}
              {day.status === "absent" && (
                <div className="w-7 h-7 rounded-full bg-[#FF5C77] text-white flex items-center justify-center text-[10px] font-extrabold shadow-xs">
                  A
                </div>
              )}
              {day.status === "upcoming" && (
                <div className="w-7 h-7 rounded-full border-2 border-[#DCE4F2] dark:border-slate-700 bg-transparent" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
