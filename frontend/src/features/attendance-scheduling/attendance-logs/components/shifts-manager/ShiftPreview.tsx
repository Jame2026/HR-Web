import { useUiText as useAppUiText } from "@/hooks/useUiText";
import {
  SHIFT_COLORS, barSegments, formatClock, formatDuration, isNextDay, lateExample, minutesOfDay, totalWorkMinutes,
  type ShiftFormValues,
} from "./shiftRules";
import { cardClass, mutedClass } from "./shiftStyles";

const BAR_LABELS = ["12 AM", "6 AM", "12 PM", "6 PM", "12 AM"];

function punchText(checkIn: boolean, checkOut: boolean) {
  if (checkIn && checkOut) return "Check in and check out";
  if (checkIn) return "Check in only";
  return checkOut ? "Check out only" : "No punches required";
}

function usePreviewRows({ windows, breakMode, breakFrom, breakTo, lateGrace, earlyGrace, lateCountMode, mustCheckIn, mustCheckOut }: ShiftFormValues) {
  const $ui = useAppUiText();
  const unknown = $ui("Enter the times to see this.");
  // The backend measures lateness from the first window and early leave from the last one.
  const start = minutesOfDay(windows[0].time_in);
  const end = minutesOfDay(windows[windows.length - 1].time_out);

  const hours = windows.map((window) => {
    const from = minutesOfDay(window.time_in);
    const to = minutesOfDay(window.time_out);
    if (from === null || to === null) return unknown;
    const range = { value0: formatClock(from), value1: formatClock(to) };
    return isNextDay(window, windows[0])
      ? $ui("{{value0}} to {{value1}} (next day)", range)
      : $ui("{{value0}} to {{value1}}", range);
  });

  let rest = $ui("The gap between shift windows is the unpaid break.");
  if (windows.length === 1) {
    const from = minutesOfDay(breakFrom);
    const to = minutesOfDay(breakTo);
    if (breakMode === "none") rest = $ui("No break");
    else if (breakMode === "company") rest = $ui("Company break");
    else if (from === null || to === null) rest = unknown;
    else rest = $ui("{{value0}} to {{value1}}", { value0: formatClock(from), value1: formatClock(to) });
  }

  let late = unknown;
  if (start !== null) {
    const example = lateExample(start, lateGrace, lateCountMode);
    late = $ui("On time until {{value0}}. Arriving at {{value1}} counts as {{value2}} min late.", {
      value0: formatClock(example.onTimeUntil), value1: formatClock(example.arrival), value2: example.countedMinutes,
    });
  }

  let early = unknown;
  if (end !== null) {
    early = $ui("Any minute before {{value0}} counts as early leave.", { value0: formatClock(end) });
    if (earlyGrace > 0) early += ` ${$ui("A reason is required before {{value0}}.", { value0: formatClock(end - earlyGrace) })}`;
  }

  return [
    { label: $ui("Hours"), text: hours.join(", ") },
    { label: $ui("Break"), text: rest },
    { label: $ui("Arriving late"), text: late },
    { label: $ui("Leaving early"), text: early },
    { label: $ui("Punches required"), text: $ui(punchText(mustCheckIn, mustCheckOut)) },
  ];
}

export function ShiftPreview({ values }: Readonly<{ values: ShiftFormValues }>) {
  const $ui = useAppUiText();
  const rows = usePreviewRows(values);
  const color = /^#[0-9a-f]{6}$/i.test(values.color) ? values.color : SHIFT_COLORS[0];

  return (
    <aside aria-label={$ui("Shift preview")} className={`${cardClass} overflow-hidden !p-0 xl:sticky xl:top-4 xl:self-start`}>
      <div className="h-2" style={{ backgroundColor: color }} />
      <div className="space-y-5 p-6">
        <div>
          <p className={`break-words text-sm ${mutedClass}`}>{values.code.trim().toUpperCase() || $ui("No code yet")}</p>
          <p className="break-words text-lg font-bold text-[#111827] dark:text-foreground">{values.name.trim() || $ui("Untitled shift")}</p>
        </div>
        <div>
          <p className="text-4xl font-extrabold text-[#111827] dark:text-foreground">{formatDuration(totalWorkMinutes(values))}</p>
          <p className={`text-sm ${mutedClass}`}>{$ui("work time per day, after breaks")}</p>
        </div>
        <div aria-hidden="true">
          <div className="relative h-7 overflow-hidden rounded-md bg-[#F4F6F9] dark:bg-muted">
            {values.windows.flatMap((window) => barSegments(window).map(({ from, to }) => (
              <span
                key={`${window.id}-${from}`}
                className="absolute inset-y-0"
                style={{ left: `${(from / 1440) * 100}%`, width: `${((to - from) / 1440) * 100}%`, backgroundColor: color }}
              />
            )))}
          </div>
          <div className={`mt-1.5 flex justify-between text-[11px] ${mutedClass}`}>
            {BAR_LABELS.map((label, index) => <span key={`${index}-${label}`}>{label}</span>)}
          </div>
        </div>
        <dl className="divide-y divide-[#E4E8EF] border-t border-[#E4E8EF] dark:divide-border dark:border-border">
          {rows.map(({ label, text }) => (
            <div key={label} className="py-3">
              <dt className="text-sm font-semibold text-[#111827] dark:text-foreground">{label}</dt>
              <dd className={`text-sm ${mutedClass}`}>{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </aside>
  );
}
