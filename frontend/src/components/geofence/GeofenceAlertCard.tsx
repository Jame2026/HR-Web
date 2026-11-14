import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
    <div className={`fixed right-3 left-3 sm:left-auto z-[70] sm:w-full sm:max-w-sm animate-in fade-in duration-200 pointer-events-auto ${isCheckin ? "top-3 sm:top-4 slide-in-from-top-3" : "bottom-24 lg:bottom-5 slide-in-from-bottom-3"}`}>
      <div className="bg-white border border-border rounded-xl shadow-lg p-3 flex items-start gap-2 text-foreground backdrop-blur-md">
        <i className={`${getIcon()} text-base shrink-0 mt-0.5`} />

        <div className="flex-1 min-w-0 pr-1">
          <p className="text-xs font-bold text-foreground leading-tight">
            {alertState.title}
          </p>
          <p className="text-[11.5px] text-muted-foreground leading-relaxed mt-0.5">
            {alertState.message}
          </p>
        </div>

        {(isCheckin || alertState.mode === "checkout") && (
          <button
            type="button"
            onClick={() => onAction(link)}
            className={`px-2.5 py-1.5 text-primary-foreground text-[11px] font-bold rounded-lg shadow-xs transition-all cursor-pointer shrink-0 active:scale-95 flex items-center gap-1 ${
              alertState.mode === "checkout"
                ? "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 ring-2 ring-amber-400/40 animate-pulse shadow-amber-500/25"
                : "bg-primary hover:bg-[#2096C7]"
            }`}
          >
            {alertState.mode === "checkout" && <i className="ri-alarm-warning-fill text-xs" />}
            <span>{isCheckin ? $ui("Check In") : $ui("Check Out")}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onDismiss}
          className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 shrink-0 p-1 cursor-pointer -mr-1"
          title={$ui("Close")}
          aria-label={$ui("Dismiss notification")}
        >
          <i className="ri-close-line text-base" />
        </button>
      </div>
    </div>
  );
});
