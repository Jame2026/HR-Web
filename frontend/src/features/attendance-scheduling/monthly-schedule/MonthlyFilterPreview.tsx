import { useState } from "react";
import { TimeSheetLegend } from "./TimeSheetLegend";
import { useUiText } from "@/hooks/useUiText";
import { toYMD } from "@/lib/date";
import { computeDateRangeBounds, formatYMDToDMY } from "../attendance-logs/hooks/attendanceDateRangeUtils";
import { controlStyle, type FilterStyle } from "../attendance-logs/components/recordAppearance";

export function MonthlyFilterPreview({ value }: Readonly<{ value: FilterStyle }>) {
  const ui = useUiText();
  const [roster, setRoster] = useState(false);
  const range = computeDateRangeBounds("this_month", toYMD(new Date()));
  const style = controlStyle(value);
  const timesheetLabel = value.timesheetLabel?.trim() || ui("Time Sheet");
  const rosterLabel = value.rosterLabel?.trim() || ui("Roster");
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <div style={style} className="flex w-full items-center gap-2 rounded-xl border border-input bg-muted/60 px-3 py-2 text-muted-foreground sm:w-[340px]">
        <i className="ri-search-line" aria-hidden="true" />
        <span className="truncate">{value.placeholder?.trim() || ui("Search employee...")}</span>
      </div>
      <div className="mr-auto min-w-0 sm:flex-1">{!roster && <TimeSheetLegend />}</div>
      <button type="button" style={style} onClick={() => setRoster(current => !current)}
        className="flex max-w-48 items-center gap-2 rounded-full border border-transparent bg-primary px-3.5 py-1.5 font-bold text-primary-foreground">
        <span className="truncate">{roster ? rosterLabel : timesheetLabel}</span>
        <i className="ri-arrow-left-right-line" aria-hidden="true" />
      </button>
      {range && (
        <div style={style} className="flex h-10 max-w-full items-center gap-2 rounded-lg border border-input bg-card px-2 text-[11px] tabular-nums">
          <i className="ri-arrow-left-s-line" aria-hidden="true" />
          <i className="ri-calendar-line" aria-hidden="true" />
          <span className="truncate">{formatYMDToDMY(range.start)} - {formatYMDToDMY(range.end)}</span>
          <i className="ri-arrow-right-s-line" aria-hidden="true" />
        </div>
      )}
      <div style={style} className="flex h-9 max-w-full items-center gap-2 rounded-md border border-primary/40 bg-card px-3 text-primary">
        <span className="truncate">{value.label?.trim() || ui("Filter")}</span>
        <i className="ri-arrow-down-s-line" aria-hidden="true" />
      </div>
    </div>
  );
}
