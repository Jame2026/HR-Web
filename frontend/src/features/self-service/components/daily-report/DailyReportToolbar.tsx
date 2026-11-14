import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const fmtDateLabel = (ymd: string) =>
  new Date(`${ymd}T00:00:00`).toLocaleDateString(getUiLocale("en-US"), { weekday: "short", month: "short", day: "numeric" });

interface DailyReportToolbarProps {
  view: "day" | "week" | "month" | "year";
  setView: (v: "day" | "week" | "month" | "year") => void;
  anchor: Date;
  shift: (delta: number) => void;
  setAnchor: (d: Date) => void;
  weekDays: string[];
  openAdd: () => void;
}

export function DailyReportToolbar({
  view,
  setView,
  anchor,
  shift,
  setAnchor,
  weekDays,
  openAdd,
}: DailyReportToolbarProps) {
  const $ui = useAppUiText();
  const year = anchor.getFullYear();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-1 bg-white border border-border rounded-lg p-1 shadow-2xs">
          {(["day", "week", "month", "year"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-1.5 rounded-md text-[12px] font-semibold capitalize cursor-pointer transition-colors ${
                view === v
                  ? "bg-gray-900 dark:bg-blue-600 text-white"
                  : "text-muted-foreground hover:text-foreground dark:hover:text-slate-200"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => shift(-1)}
            className="w-8 h-8 shrink-0 flex items-center justify-center border border-border rounded-lg hover:bg-accent text-foreground cursor-pointer"
          >
            <i className="ri-arrow-left-s-line" />
          </button>
          <p className="text-[13px] font-semibold text-foreground min-w-[140px] sm:min-w-[160px] text-center">
            {view === "day" &&
              anchor.toLocaleDateString(getUiLocale("en-US"), {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            {view === "week" && $ui("{{value0}} – {{value1}}", { value0: (fmtDateLabel(weekDays[0])), value1: (fmtDateLabel(weekDays[6])) })}
            {view === "month" && $ui("{{value0}} {{value1}}", { value0: (MONTHS[anchor.getMonth()]), value1: (year) })}
            {view === "year" && year}
          </p>
          <button
            onClick={() => shift(1)}
            className="w-8 h-8 shrink-0 flex items-center justify-center border border-border rounded-lg hover:bg-accent text-foreground cursor-pointer"
          >
            <i className="ri-arrow-right-s-line" />
          </button>
        </div>
        <button
          onClick={() => setAnchor(new Date())}
          className="text-primary dark:text-blue-400 text-[12px] font-medium hover:underline cursor-pointer shrink-0"
        >{$ui("Today")}</button>
      </div>
      <button
        onClick={() => openAdd()}
        className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 bg-primary dark:bg-blue-600 text-primary-foreground px-4 py-2.5 sm:py-2 rounded-lg text-[12px] font-semibold hover:bg-[#1F336A] dark:hover:bg-blue-500 shadow-2xs cursor-pointer"
      >
        <i className="ri-add-line" />{$ui("Add Entry")}</button>
    </div>
  );
}
