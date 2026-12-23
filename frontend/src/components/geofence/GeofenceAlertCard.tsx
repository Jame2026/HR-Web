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

const modeVariants: Record<GeofenceMode, AlertVariant> = {
  checkin: "info",
  checkout: "info",
  auto_checkout: "warning",
  outside_warning: "error",
  returned_notice: "success",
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

  return (
    <div className={cn(alertStackClasses(anchoredTop ? "top" : "bottom"), "z-[70]")}>
      <AlertCard
        variant={modeVariants[alertState.mode]}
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
                  onClick: () => onAction(link),
                },
              ]
            : []
        }
      />
    </div>
  );
});
