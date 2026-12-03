import { useUiText } from "@/hooks/useUiText";
import { memo, useEffect, useRef } from "react";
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
 * Mobile home hero: full-bleed blue banner with a white attendance card
 * for status and the primary Check In / Check Out action.
 */
export const MobileAttendanceHeader = memo(function MobileAttendanceHeader({
  isCheckedIn, isCheckedOut, clockInTime, clockOutTime, isOnTimeToCheckout,
  loading = false, processing = false, checkInStep = "idle", onClockOut, onClockIn,
  hasReasonForm = false,
}: MobileAttendanceHeaderProps) {
  const tx = useUiText();
  const busy = loading || processing || checkInStep === "locating";

  // Confirmation chime the moment a check-in / check-out is confirmed.
  const previousRef = useRef({ done: isCheckedIn || isCheckedOut, out: isCheckedOut });
  useEffect(() => {
    const previous = previousRef.current;
    const checkedInNow = isCheckedIn && !previous.done;
    const checkedOutNow = isCheckedOut && !previous.out;
    if (checkedInNow || checkedOutNow) playSuccessChime();
    previousRef.current = { done: isCheckedIn || isCheckedOut, out: isCheckedOut };
  }, [isCheckedIn, isCheckedOut]);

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
  if (isCheckedOut) actionLabel = tx("Completed");
  else if (hasReasonForm) actionLabel = tx("Submit");
  const busyLabel = isCheckedIn ? tx("Checking out...") : tx("Checking in...");

  return (
    <section
      aria-label={tx("Attendance")}
      className="relative -mx-4 -mt-4 overflow-hidden rounded-b-[28px] bg-primary px-5 pb-9 pt-8 shadow-[0_12px_28px_-12px_rgba(11,35,88,0.55)]"
    >
      <img
        src="/presence-banner-bg.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-left"
      />
      {/* Tint the banner artwork into the primary brand-blue family so the
          header, banner, and Check In button read as one palette. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/85 via-primary/70 to-[hsl(226,64%,26%)]/80"
      />
      <div className="relative">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 text-foreground shadow-sm">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-primary">
            <i aria-hidden="true" className="ri-calendar-2-line text-xl" />
          </span>
          <div aria-live="polite" className="min-w-0 flex-1">
            <p className="truncate text-xs text-muted-foreground">{statusLabel}</p>
            {statusTime && (
              <p className="truncate text-sm font-bold tabular-nums text-foreground">{statusTime}</p>
            )}
          </div>
          {/* Fixed width so swapping the label for a spinner cannot resize the
              button and reflow the status text on every tap. */}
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
<<<<<<< HEAD
            className="relative inline-flex h-11 min-w-[6.25rem] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-2xs transition-colors hover:bg-[hsl(226,70%,44%)] active:scale-[0.98] active:bg-[hsl(226,70%,36%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-primary"
=======
            className="relative inline-flex h-11 min-w-[6.25rem] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-2xs transition-colors hover:bg-primary/90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-primary"
>>>>>>> 818732c9a4e1064dd546f806b6f1a7d9dcfe8b96
          >
            {/* The label keeps its space while busy (invisible) so the button width
                and the status text beside it never shift mid-tap. */}
            <span className={`inline-flex items-center gap-1.5 ${busy ? "invisible" : ""}`}>
              {isCheckedOut && (
                <i aria-hidden="true" className="ri-checkbox-circle-line text-base" />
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
