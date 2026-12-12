import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { cn } from "@/lib/utils";
import { AlertCard, alertStackClasses, type AlertVariant } from "@/components/alerts";
import type { GeofenceAlertState, GeofenceMode } from "./types";

interface Props {
  alertState: GeofenceAlertState;
  onDismiss: () => void;
  onAction: (link: string) => void;
}

const modeStyles: Record<GeofenceMode, { variant: AlertVariant; icon: string }> = {
  checkin: { variant: "info", icon: "ri-map-pin-user-fill" },
  checkout: { variant: "info", icon: "ri-logout-box-r-fill" },
  auto_checkout: { variant: "warning", icon: "ri-time-fill" },
  outside_warning: { variant: "error", icon: "ri-map-pin-distance-fill" },
  returned_notice: { variant: "success", icon: "ri-checkbox-circle-fill" },
};

export const GeofenceAlertCard = memo(function GeofenceAlertCard({ alertState, onDismiss, onAction }: Props) {
  const $ui = useAppUiText();
  const isCheckin = alertState.mode === "checkin";
  const isCheckout = alertState.mode === "checkout";
  // Perimeter presence notices (left / returned) sit at the top like the check-in
  // alert, so they never cover the mobile bottom navigation.
  const anchoredTop =
    isCheckin || alertState.mode === "outside_warning" || alertState.mode === "returned_notice";
  const link = isCheckin
    ? "/self-service?tab=checkin&quickCheckIn=1"
    : "/self-service?tab=checkin&quickCheckOut=1";

  const { variant, icon } = modeStyles[alertState.mode];

  return (
    <div className={cn(alertStackClasses(anchoredTop ? "top" : "bottom"), "z-[70]")}>
      <AlertCard
        className="pointer-events-auto"
        variant={variant}
        icon={icon}
        title={alertState.title}
        message={alertState.message}
        onClose={onDismiss}
        closeLabel={$ui("Close")}
        actions={
          isCheckin || isCheckout
            ? [
                {
                  id: "geofence-action",
                  label: isCheckin ? $ui("Check In") : $ui("Check Out"),
                  icon: isCheckout ? "ri-alarm-warning-fill" : undefined,
                  onClick: () => onAction(link),
                },
              ]
            : []
        }
      />
    </div>
  );
});
