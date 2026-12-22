import { memo, useMemo, useState } from "react";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

interface DatePickerCalendarProps {
  selectedIso?: string | null;
  min?: string;
  max?: string;
  onSelect: (iso: string) => void;
}

function toIso(year: number, monthIndex: number, day: number): string {
  const date = new Date(year, monthIndex, day);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseInitialView(selectedIso?: string | null): { year: number; month: number } {
  if (selectedIso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(selectedIso);
    if (match) {
      return { year: Number(match[1]), month: Number(match[2]) - 1 };
    }
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

export const DatePickerCalendar = memo(function DatePickerCalendar({
  selectedIso,
  min,
  max,
  onSelect,
}: Readonly<DatePickerCalendarProps>) {
  const normalizedSelected = selectedIso ? selectedIso.split("T")[0] : "";
  const todayIso = useMemo(() => {
    const now = new Date();
    return toIso(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [view, setView] = useState(() => parseInitialView(normalizedSelected));
  const [pickingMonthYear, setPickingMonthYear] = useState(false);

  const minIso = min ? min.split("T")[0] : "";
  const maxIso = max ? max.split("T")[0] : "";

  const cells = useMemo(() => {
    const firstDayOfMonth = new Date(view.year, view.month, 1);
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
    const prevMonthDays = new Date(view.year, view.month, 0).getDate();

    const list: Array<{ day: number; iso: string; outside: boolean }> = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      list.push({ day: d, iso: toIso(view.year, view.month - 1, d), outside: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({ day: d, iso: toIso(view.year, view.month, d), outside: false });
    }
    let nextDay = 1;
    while (list.length < 42) {
      list.push({ day: nextDay, iso: toIso(view.year, view.month + 1, nextDay), outside: true });
      nextDay++;
    }
    return list;
  }, [view.year, view.month]);

  const stepMonth = (delta: number) => {
    setView((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const stepYear = (delta: number) => {
    setView((prev) => ({ ...prev, year: prev.year + delta }));
  };

  return (
    <div className="w-[264px] select-none font-sans text-foreground">
      {/* Header */}
      <div className="flex items-center justify-between pb-3">
        <button
          type="button"
          onClick={() => setPickingMonthYear((open) => !open)}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-sm font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
        >
          <span>{pickingMonthYear ? view.year : `${MONTH_NAMES[view.month]} ${view.year}`}</span>
          <i className={`ri-arrow-down-s-fill text-sm text-muted-foreground transition-transform ${pickingMonthYear ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => (pickingMonthYear ? stepYear(-1) : stepMonth(-1))}
            aria-label={pickingMonthYear ? "Previous year" : "Previous month"}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <i className="ri-arrow-left-s-line text-base" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => (pickingMonthYear ? stepYear(1) : stepMonth(1))}
            aria-label={pickingMonthYear ? "Next year" : "Next month"}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <i className="ri-arrow-right-s-line text-base" aria-hidden="true" />
          </button>
        </div>
      </div>

      {pickingMonthYear ? (
        <div className="grid grid-cols-3 gap-1.5 py-1">
          {SHORT_MONTHS.map((label, idx) => {
            const active = idx === view.month;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setView((prev) => ({ ...prev, month: idx }));
                  setPickingMonthYear(false);
                }}
                className={`h-9 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1976d2] text-white"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          {/* Weekdays */}
          <div className="grid grid-cols-7 border-b border-border/60 pb-2 text-center text-[11px] font-medium text-muted-foreground">
            {WEEKDAYS.map((day, idx) => (
              <span key={`${day}-${idx}`}>{day}</span>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-y-1 pt-2 text-center">
            {cells.map((cell) => {
              const isSelected = Boolean(normalizedSelected && cell.iso === normalizedSelected);
              const isToday = cell.iso === todayIso;
              const isDisabled = Boolean((minIso && cell.iso < minIso) || (maxIso && cell.iso > maxIso));

              let cellClass = "text-foreground hover:bg-muted";
              if (isSelected) {
                cellClass = "bg-[#1976d2] text-white font-semibold hover:bg-[#1565c0]";
              } else if (isToday) {
                cellClass = "ring-1 ring-foreground/80 text-foreground font-medium hover:bg-muted";
              } else if (cell.outside) {
                cellClass = "text-muted-foreground/45 hover:bg-muted";
              }

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => onSelect(cell.iso)}
                  aria-label={cell.iso}
                  aria-pressed={isSelected}
                  className={`mx-auto flex size-8 items-center justify-center rounded-full text-xs transition-colors ${
                    isDisabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer"
                  } ${cellClass}`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
});
