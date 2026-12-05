import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
import { memo, useEffect, useRef, useState } from "react";
import type { CheckInStep } from "../types";
import { playSuccessChime, playTapSound } from "./checkin/checkInSounds";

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
 * Mobile home attendance card: live clock, today's status and the primary
 * Check In / Check Out action.
 */
export const MobileAttendanceHeader = memo(function MobileAttendanceHeader({
  isCheckedIn, isCheckedOut, clockInTime, clockOutTime, isOnTimeToCheckout,
  loading = false, processing = false, checkInStep = "idle", onClockOut, onClockIn,
  hasReasonForm = false,
}: MobileAttendanceHeaderProps) {
  const tx = useUiText();
  const busy = loading || processing || checkInStep === "locating";

  // Ticking device clock (HH:MM:SS AM/PM) for the card.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Confirmation chime the moment a check-in / check-out is confirmed.
  const previousRef = useRef({ done: isCheckedIn || isCheckedOut, out: isCheckedOut });
  useEffect(() => {
    const previous = previousRef.current;
    const checkedInNow = isCheckedIn && !previous.done;
    const checkedOutNow = isCheckedOut && !previous.out;
    if (checkedInNow || checkedOutNow) playSuccessChime();
    previousRef.current = { done: isCheckedIn || isCheckedOut, out: isCheckedOut };
  }, [isCheckedIn, isCheckedOut]);

  const timeLabel = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const dateLabel = now.toLocaleDateString(getUiLocale("en-US"), {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  let statusLabel = tx("Not checked in");
  let statusTime = "";
  if (loading) {
    statusLabel = tx("Loading...");
  } else if (isCheckedOut) {
    statusLabel = tx("Checked out at");
    statusTime = formatClock(clockOutTime);
  } else if (isCheckedIn) {
    statusLabel = isOnTimeToCheckout ? tx("Time to check out") : tx("Checked in at");
    statusTime = isOnTimeToCheckout ? "" : formatClock(clockInTime);
  }

  let actionLabel = isCheckedIn ? tx("Check Out") : tx("Check In");
  if (isCheckedOut) actionLabel = tx("Completed");
  else if (hasReasonForm) actionLabel = tx("Submit");
  const busyLabel = isCheckedIn ? tx("Checking out...") : tx("Checking in...");

  const statusIcon = isCheckedOut
    ? "ri-checkbox-circle-fill"
    : isCheckedIn
    ? "ri-timer-flash-line"
    : "ri-time-line";

  return (
    <section aria-label={tx("Attendance")}>
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#4C57D8] via-[#5C6BE8] to-[#8B96FF] p-4 text-white shadow-lg shadow-indigo-900/20 dark:from-[#282F63] dark:via-[#333C7A] dark:to-[#3F4A98] dark:shadow-black/40">
        {/* Soft light so the gradient does not read as a flat purple block. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-white/15 blur-2xl dark:bg-white/5"
        />

        <div className="relative flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[27px] font-bold leading-none tracking-tight tabular-nums sm:text-3xl">
              {timeLabel}
            </p>
            <p className="mt-1.5 truncate text-[11.5px] font-medium text-white/75 dark:text-white/60">{dateLabel}</p>
            <p
              aria-live="polite"
              className="mt-2 flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-white/90 dark:text-white/80"
            >
              <i aria-hidden="true" className={`${statusIcon} shrink-0 text-sm`} />
              <span className="truncate">
                {statusLabel}
                {statusTime && <span className="ml-1 tabular-nums">{statusTime}</span>}
              </span>
            </p>
          </div>

          {/* Fixed width so swapping the label for a spinner cannot resize the
              button and reflow the clock beside it. */}
          <button
            type={hasReasonForm ? "submit" : "button"}
            form={hasReasonForm ? "attendance-reason-form" : undefined}
            disabled={busy || isCheckedOut}
            aria-busy={busy}
            aria-label={busy ? busyLabel : actionLabel}
            onClick={
              hasReasonForm
                ? undefined
                : () => {
                    // Tap feedback first, then start verification.
                    playTapSound();
                    if (isCheckedIn && !isCheckedOut) onClockOut();
                    else onClockIn();
                  }
            }
            className="relative inline-flex h-11 min-w-[7.5rem] shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-[#4B57D6] shadow-sm transition-all hover:bg-white/95 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#5462E4] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white/10 dark:text-white dark:shadow-none dark:ring-1 dark:ring-white/20 dark:hover:bg-white/15 dark:focus-visible:ring-offset-[#333C7A]"
          >
            <span className={`inline-flex items-center gap-1.5 ${busy ? "invisible" : ""}`}>
              {isCheckedOut ? (
                <i aria-hidden="true" className="ri-checkbox-circle-fill text-base" />
              ) : (
                <i
                  aria-hidden="true"
                  className={`${isCheckedIn ? "ri-logout-box-r-line" : "ri-login-box-line"} text-base`}
                />
              )}
              {actionLabel}
            </span>
            {busy && (
              <i aria-hidden="true" className="ri-loader-4-line absolute animate-spin text-base" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
});
