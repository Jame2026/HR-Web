import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { TIMELINE_HOURS } from "../../constants";

export const TimelineHeader = memo(function TimelineHeader() {
  const $ui = useAppUiText();
  return (
    <div className="flex border-b border-border bg-muted sticky top-0 z-20 backdrop-blur-xs">
      <div className="w-60 sm:w-72 p-3.5 font-bold text-[11px] text-muted-foreground uppercase tracking-wider border-r border-border shrink-0 flex items-center">
        <i className="ri-building-2-line mr-1.5 text-sm text-primary" />
        <span>{$ui("Meeting Room Space")}</span>
      </div>
      <div className="flex-1 grid grid-cols-12 min-w-[960px]">
        {TIMELINE_HOURS.slice(0, 12).map((h) => (
          <div
            key={h}
            className="p-3 text-center text-xs font-semibold text-foreground border-r border-border last:border-r-0 flex items-center justify-center"
          >
            {h > 12 ? $ui("{{value0}} PM", { value0: (h - 12) }) : h === 12 ? $ui("12 PM") : $ui("{{value0}} AM", { value0: (h) })}
          </div>
        ))}
      </div>
    </div>
  );
});
