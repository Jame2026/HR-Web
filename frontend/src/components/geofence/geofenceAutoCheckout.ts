import { api } from "@/shared/lib/apiClient";
import { getCurrentPosition } from "@/lib/geo";
import type { GeofenceAlertState } from "./types";
import { formatMinToLabel } from "./geofenceScheduleUtils";

/** The server resolves the daily shift end, settings, overtime and current position. */
export async function executeAutoCheckout(recordId: string): Promise<GeofenceAlertState | null> {
  let position: GeolocationPosition;
  try {
    position = await getCurrentPosition({ maximumAge: 0 });
  } catch {
    return null; // Unavailable or denied GPS must never close an attendance record.
  }
  const result = await api.post<{ checkedOutCount: number; time?: string; alert?: GeofenceAlertState | null }>(`/attendance/records/${recordId}/auto-checkout`, {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    timestamp: position.timestamp,
  });
  if (result.alert) return result.alert;
  if (!result.checkedOutCount || !result.time) return null;
  const [hour, minute] = result.time.split(":").map(Number);
  const label = formatMinToLabel(hour * 60 + minute);
  return {
    mode: "auto_checkout",
    title: "Automatic Checkout Completed",
    message: `You were automatically checked out at ${label} after leaving the company.`,
  };
}
