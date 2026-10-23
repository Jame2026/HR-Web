import { memo } from "react";
import { useGeofenceAttendance } from "./geofence/useGeofenceAttendance";
import { GeofenceAlertCard } from "./geofence/GeofenceAlertCard";

export const GeofenceCheckInAlert = memo(function GeofenceCheckInAlert() {
  const { alertState, dismissAlert, navigateAlert } = useGeofenceAttendance();

  if (!alertState) return null;

  return (
    <GeofenceAlertCard
      alertState={alertState}
      onDismiss={dismissAlert}
      onAction={navigateAlert}
    />
  );
});

export default GeofenceCheckInAlert;
