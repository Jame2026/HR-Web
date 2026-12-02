import { useUiText } from "@/hooks/useUiText";

interface AttendanceDetailTimelineProps {
  checkIn: string | null;
  checkOut: string | null;
  checkInGps: boolean;
  checkOutGps: boolean;
}

function formatClock(value: string): string {
  const [hours, minutes] = value.split(":");
  const hour = Number(hours);
  if (!Number.isFinite(hour) || !minutes) return value;
  return `${hour % 12 || 12}:${minutes.padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

interface TimelineEntryProps {
  title: "Check In" | "Check Out";
  time: string;
  gpsVerified: boolean;
}

function TimelineEntry({ title, time, gpsVerified }: TimelineEntryProps) {
  const $ui = useUiText();
  const checkIn = title === "Check In";

  return (
    <li className="flex items-center gap-3 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${checkIn ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300" : "bg-orange-50 text-orange-500 dark:bg-orange-950/50 dark:text-orange-300"}`}>
        <i aria-hidden="true" className={`${checkIn ? "ri-login-box-line" : "ri-logout-box-line"} text-lg`} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-foreground">{$ui(title)}</p>
        <p className="mt-1 truncate text-[11px] text-muted-foreground">
          {formatClock(time)} · {$ui(gpsVerified ? "GPS verified" : "No GPS location recorded")}
        </p>
      </div>
    </li>
  );
}

export function AttendanceDetailTimeline({
  checkIn,
  checkOut,
  checkInGps,
  checkOutGps,
}: AttendanceDetailTimelineProps) {
  const $ui = useUiText();
  const hasEntries = Boolean(checkIn || checkOut);

  return (
    <section aria-label={$ui("Timeline")} className="rounded-2xl border border-slate-100 bg-card p-4 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.25)] dark:border-border">
      <h2 className="mb-3 text-sm font-bold text-foreground">{$ui("Timeline")}</h2>
      {hasEntries ? (
        <ol>
          {checkIn && (
            <TimelineEntry
              title="Check In"
              time={checkIn}
              gpsVerified={checkInGps}
            />
          )}
          {checkOut && (
            <TimelineEntry
              title="Check Out"
              time={checkOut}
              gpsVerified={checkOutGps}
            />
          )}
        </ol>
      ) : (
        <p className="py-6 text-center text-xs text-muted-foreground">{$ui("No clock-in/out records for this period.")}</p>
      )}
    </section>
  );
}
