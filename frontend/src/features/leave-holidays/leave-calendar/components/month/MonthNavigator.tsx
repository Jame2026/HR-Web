import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { MONTHS } from "../../constants";

interface MonthNavigatorProps {
  month: number;
  year: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onJumpToToday: () => void;
}

export const MonthNavigator = memo(function MonthNavigator({
  month,
  year,
  onPrevMonth,
  onNextMonth,
  onJumpToToday,
}: MonthNavigatorProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center justify-between gap-4 mb-4">
      <div className="flex items-center gap-3">
        <h2 className="text-xl sm:text-2xl font-black text-foreground">
          {MONTHS[month]} {year}
        </h2>
        <button
          onClick={onJumpToToday}
          className="px-2.5 py-1 text-xs font-bold text-foreground hover:text-foreground bg-muted hover:bg-accent rounded-lg transition-colors cursor-pointer"
        >{$ui("Today")}</button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={onPrevMonth}
          className="p-2 rounded-xl border border-border hover:bg-accent text-foreground transition-colors cursor-pointer"
          title={$ui("Previous Month")}
        >
          <i className="ri-arrow-left-s-line text-base" />
        </button>
        <button
          onClick={onNextMonth}
          className="p-2 rounded-xl border border-border hover:bg-accent text-foreground transition-colors cursor-pointer"
          title={$ui("Next Month")}
        >
          <i className="ri-arrow-right-s-line text-base" />
        </button>
      </div>
    </div>
  );
});
