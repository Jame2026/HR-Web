import { useUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";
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

export const MobileAttendanceHeader = memo(function MobileAttendanceHeader({
  isCheckedIn, isCheckedOut, clockInTime, clockOutTime, isOnTimeToCheckout,
  loading = false, processing = false, checkInStep = "idle", onClockOut, onClockIn,
  hasReasonForm = false,
}: MobileAttendanceHeaderProps) {
  const tx = useUiText();
  const busy = loading || processing || checkInStep === "locating";
  return (
    <section aria-label={tx("Attendance")} className="rounded-xl border border-primary/20 bg-card p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
          <i aria-hidden="true" className="ri-fingerprint-line text-2xl" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{tx("Attendance")}</h2>
          <p aria-live="polite" className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {loading ? tx("Loading...") : isCheckedOut ? tx("Shift Completed") : isOnTimeToCheckout ? tx("Time to check out") : isCheckedIn ? tx("Checked In") : tx("Not checked in")}
          </p>
        </div>
      </div>
      <dl className="my-5 grid grid-cols-2 gap-4 rounded-lg bg-muted/60 p-4">
        <div>
          <dt className="text-xs text-muted-foreground">{tx("Check In")}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{clockInTime?.slice(0, 5) || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{tx("Check Out")}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{clockOutTime?.slice(0, 5) || "—"}</dd>
        </div>
      </dl>
      <Button
        type={hasReasonForm ? "submit" : "button"}
        form={hasReasonForm ? "attendance-reason-form" : undefined}
        disabled={busy || isCheckedOut}
        aria-busy={busy}
        onClick={hasReasonForm ? undefined : isCheckedIn && !isCheckedOut ? onClockOut : onClockIn}
        variant={isCheckedOut ? "secondary" : "default"}
        className="h-auto min-h-12 w-full whitespace-normal py-3 text-sm"
      >
        <i aria-hidden="true" className={`${busy ? "ri-loader-4-line animate-spin" : isCheckedOut ? "ri-checkbox-circle-line" : isCheckedIn ? "ri-logout-box-r-line" : "ri-login-box-line"} text-lg`} />
        {loading ? tx("Loading...") : busy ? (isCheckedIn ? tx("Checking out...") : tx("Checking in...")) : isCheckedOut ? tx("Shift Completed") : isCheckedIn ? tx("Check Out") : tx("Check In")}
      </Button>
    </section>
  );
});
