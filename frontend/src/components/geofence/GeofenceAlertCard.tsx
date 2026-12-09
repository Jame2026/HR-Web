import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { memo } from "react";
import type { GeofenceAlertState } from "./types";

interface Props {
  alertState: GeofenceAlertState;
  onDismiss: () => void;
  onAction: (link: string) => void;
}

export const GeofenceAlertCard = memo(function GeofenceAlertCard({ alertState, onDismiss, onAction }: Props) {
  const $ui = useAppUiText();
  const isCheckin = alertState.mode === "checkin";
  // Perimeter presence notices (left / returned) sit at the top like the check-in
  // alert, so they never cover the mobile bottom navigation.
  const anchoredTop = isCheckin
    || alertState.mode === "outside_warning"
    || alertState.mode === "returned_notice";
  const link = isCheckin
    ? "/self-service?tab=checkin&quickCheckIn=1"
    : "/self-service?tab=checkin&quickCheckOut=1";

  const getIcon = () => {
    switch (alertState.mode) {
      case "auto_checkout":
        return "ri-time-line text-amber-500";
      case "checkin":
        return "ri-map-pin-user-line text-[#2b8de3]";
      case "outside_warning":
        return "ri-map-pin-distance-line text-rose-500";
      case "returned_notice":
        return "ri-checkbox-circle-fill text-emerald-500";
      default:
        return "ri-logout-box-r-line text-[#2b8de3]";
    }
  };

  return (
    <div className={`fixed right-3 left-3 sm:left-auto z-[70] sm:w-full sm:max-w-xl animate-in fade-in duration-200 pointer-events-auto ${anchoredTop ? "top-3 sm:top-4 slide-in-from-top-3" : "bottom-24 lg:bottom-5 slide-in-from-bottom-3"}`}>
      <div className={`flex items-center gap-2.5 rounded-[26px] border-2 p-3 text-foreground shadow-xl backdrop-blur-md sm:gap-3 sm:p-4 ${isCheckin ? "border-primary/40 bg-primary/10 shadow-primary/15" : "border-border bg-card"}`}>
        <div className={`flex size-10 shrink-0 items-center justify-center rounded-full ring-1 sm:size-12 ${isCheckin ? "bg-primary/15 text-primary ring-primary/25" : "bg-muted ring-border"}`}>
          <i className={`${getIcon()} text-xl sm:text-2xl`} />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-foreground leading-tight sm:text-base">
            {alertState.title}
          </p>
          <p className="text-xs text-muted-foreground leading-snug mt-1 sm:text-sm">
            {alertState.message}
          </p>
        </div>

        {(isCheckin || alertState.mode === "checkout") && (
          <Button
            type="button"
            onClick={() => onAction(link)}
            className={`h-10 shrink-0 rounded-full px-4 text-xs font-semibold shadow-md active:scale-95 sm:h-11 sm:px-5 sm:text-sm ${
              alertState.mode === "checkout"
                ? "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 ring-2 ring-amber-400/40 animate-pulse shadow-amber-500/25"
                : "shadow-primary/20"
            }`}
          >
            {alertState.mode === "checkout" && <i className="ri-alarm-warning-fill text-xs" />}
            <span>{isCheckin ? $ui("Check In") : $ui("Check Out")}</span>
          </Button>
        )}

        <button
          type="button"
          onClick={onDismiss}
          className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary shrink-0 cursor-pointer"
          title={$ui("Close")}
          aria-label={$ui("Dismiss notification")}
        >
          <i className="ri-close-line text-xl" />
        </button>
      </div>
    </div>
  );
});
