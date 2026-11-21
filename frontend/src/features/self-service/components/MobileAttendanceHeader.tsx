import { useUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { CheckInStep } from "../types";

interface MobileAttendanceHeaderProps {
  isCheckedIn: boolean;
  isCheckedOut: boolean;
  clockInTime?: string | null;
  clockOutTime?: string | null;
  isOnTimeToCheckout?: boolean;
  loading?: boolean;
  processing?: boolean;
  checkInStep?: CheckInStep;
  onClockOut: () => void;
  onClockIn: () => void;
  onGoToCheckIn?: () => void;
  hasReasonForm?: boolean;
}

/** "07:57:40" from "07:57:40" / "07:57:40.123" / "07:57". */
function formatClock(value?: string | null): string {
  if (!value) return "—";
  return value.length >= 8 ? value.slice(0, 8) : value.slice(0, 5);
}

/**
 * Mobile home hero: full-bleed blue banner with the brand and a white
 * attendance card (status + primary Check In / Check Out action).
 */
export const MobileAttendanceHeader = memo(function MobileAttendanceHeader({
  isCheckedIn, isCheckedOut, clockInTime, clockOutTime, isOnTimeToCheckout,
  loading = false, processing = false, checkInStep = "idle", onClockOut, onClockIn,
  hasReasonForm = false,
}: MobileAttendanceHeaderProps) {
  const tx = useUiText();
  const busy = loading || processing || checkInStep === "locating";

  let statusLabel = tx("Not checked in yet");
  let statusTime = tx("Tap Check In to start");
  if (loading) {
    statusLabel = tx("Loading...");
    statusTime = "";
  } else if (isCheckedOut) {
    statusLabel = tx("Checked out at");
    statusTime = formatClock(clockOutTime);
  } else if (isCheckedIn) {
    statusLabel = isOnTimeToCheckout ? tx("Time to check out") : tx("Checked in at");
    statusTime = formatClock(clockInTime);
  }

  let actionLabel = isCheckedIn ? tx("Check Out") : tx("Check In");
  if (loading) actionLabel = tx("Loading...");
  else if (busy) actionLabel = isCheckedIn ? tx("Checking out...") : tx("Checking in...");
  else if (isCheckedOut) actionLabel = tx("Completed");

  return (
    <section
      aria-label={tx("Attendance")}
      className="relative -mx-4 -mt-4 overflow-hidden rounded-b-[28px] bg-[#0B2358] px-5 pb-9 pt-6 shadow-[0_12px_28px_-12px_rgba(11,35,88,0.55)]"
    >
      <img
        src="/presence-banner-bg.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-left"
      />
      <div className="relative">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            <img src="/logo-mark.png" alt="" className="h-full w-full object-contain" />
          </span>
          <span className="text-xl font-bold tracking-tight text-white">{tx("HRSystem")}</span>
        </div>

        <div className="mt-6 flex items-center gap-3 rounded-2xl bg-white p-3.5 text-slate-900 shadow-[0_10px_24px_-10px_rgba(2,6,23,0.45)] dark:bg-card dark:text-foreground">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0B2358] dark:bg-muted dark:text-primary">
            <i aria-hidden="true" className="ri-calendar-2-line text-xl" />
          </span>
          <div aria-live="polite" className="min-w-0 flex-1">
            <p className="truncate text-xs text-slate-500 dark:text-muted-foreground">{statusLabel}</p>
            {statusTime && (
              <p className="truncate text-sm font-bold tabular-nums text-slate-900 dark:text-foreground">{statusTime}</p>
            )}
          </div>
          <button
            type={hasReasonForm ? "submit" : "button"}
            form={hasReasonForm ? "attendance-reason-form" : undefined}
            disabled={busy || isCheckedOut}
            aria-busy={busy}
            onClick={hasReasonForm ? undefined : isCheckedIn && !isCheckedOut ? onClockOut : onClockIn}
            className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold shadow-sm transition-[background-color,transform] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 disabled:cursor-not-allowed ${
              isCheckedOut
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                : "bg-[#22a6e0] text-white hover:bg-[#1592c9] disabled:opacity-70"
            }`}
          >
            {(busy || isCheckedOut) && (
              <i aria-hidden="true" className={`${busy ? "ri-loader-4-line animate-spin" : "ri-checkbox-circle-line"} text-base`} />
            )}
            <span>{actionLabel}</span>
          </button>
        </div>
      </div>
    </section>
  );
});
