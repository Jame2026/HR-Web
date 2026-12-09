import { getUiLocale } from "@/i18n/locale";
import { distanceMeters } from "@/lib/geo";
import { zonedParts } from "@/lib/date";
import { notifyGeofenceEvent } from "@/lib/attendanceNotify";
import { sendPushNotificationSafe } from "@/lib/pushNotify";
import type { BranchGeofence, GeofenceAlertState } from "./types";

const CHECKIN_WINDOW = { startMin: 6 * 60, endMin: 11 * 60 + 59 };

export interface LocationUpdateParams {
  coords: { latitude: number; longitude: number };
  branch: BranchGeofence;
  employeeName: string;
  employeeId: string;
  hasClockedIn: boolean;
  hasClockedOut: boolean;
  timezone: string;
  dedupeKey: (mode: string) => string;
  alertedModes: Set<string>;
  geoPresence: { current: "inside" | "outside" | null };
  onAlert: (alert: GeofenceAlertState) => void;
  onClearAlert: () => void;
  onNavigate: (link: string) => void;
}

export function handleGeofenceLocationUpdate({
  coords,
  branch,
  employeeName,
  employeeId,
  hasClockedIn,
  hasClockedOut,
  timezone,
  dedupeKey,
  alertedModes,
  geoPresence,
  onAlert,
  onClearAlert,
  onNavigate,
}: LocationUpdateParams) {
  if (!branch.latitude || !branch.longitude) return;

  const dist = distanceMeters(coords.latitude, coords.longitude, branch.latitude, branch.longitude);
  const proximityRadius = Math.max(branch.geofence_radius_m || 100, 100);

  // 1. Morning Check-In Proximity Alert (Within ~100m, before checking in)
  if (!hasClockedIn && dist <= proximityRadius) {
    if (!alertedModes.has("checkin_geo") && !localStorage.getItem(dedupeKey("checkin_geo"))) {
      const mins = zonedParts(new Date(), timezone).minutesOfDay;
      if (mins >= CHECKIN_WINDOW.startMin && mins <= CHECKIN_WINDOW.endMin) {
        alertedModes.add("checkin_geo");
        localStorage.setItem(dedupeKey("checkin_geo"), "1");

        const branchShortName = branch.name.replace(/\s*\(OPS SOLUTIONS CO\.,?\s*LTD\)\s*$/i, "");
        const checkinTitle = `Arrived near ${branchShortName} (~${Math.round(dist)}m)`;
        const checkinMsg = "You haven't checked in yet. Tap Check In.";
        const link = "/self-service?tab=checkin&quickCheckIn=1";

        onAlert({
          branchName: branch.name,
          mode: "checkin",
          title: checkinTitle,
          message: checkinMsg,
        });

        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          const n = new Notification(checkinTitle, { body: checkinMsg, icon: "/favicon.png" });
          n.onclick = () => { window.focus(); onNavigate(link); };
        }

        sendPushNotificationSafe({
          title: checkinTitle,
          body: checkinMsg,
          data: { link },
        });
      }
    }
  }

  // 2. Active Shift GPS Departure & Return Tracking
  if (hasClockedIn && !hasClockedOut) {
    const now = new Date();
    const timeLabel = now.toLocaleTimeString(getUiLocale("en-US"), { hour: "numeric", minute: "2-digit", hour12: true });

    if (dist > proximityRadius) {
      if (geoPresence.current !== "outside" && localStorage.getItem(dedupeKey("geo_presence")) !== "outside") {
        geoPresence.current = "outside";
        localStorage.setItem(dedupeKey("geo_presence"), "outside");

        notifyGeofenceEvent({
          employeeName,
          employeeId,
          branchName: branch.name,
          distanceMeters: dist,
          radiusMeters: proximityRadius,
          timeLabel,
          type: "left_perimeter",
        });

        onAlert({
          branchName: branch.name,
          mode: "outside_warning",
          title: "Outside Workplace Perimeter",
          message: `${employeeName} left ${branch.name} at ${timeLabel} (~${Math.round(dist)}m away).`,
        });
      }
    } else {
      if (geoPresence.current === "outside" || localStorage.getItem(dedupeKey("geo_presence")) === "outside") {
        geoPresence.current = "inside";
        localStorage.setItem(dedupeKey("geo_presence"), "inside");

        notifyGeofenceEvent({
          employeeName,
          employeeId,
          branchName: branch.name,
          distanceMeters: dist,
          radiusMeters: proximityRadius,
          timeLabel,
          type: "returned_perimeter",
        });

        onAlert({
          branchName: branch.name,
          mode: "returned_notice",
          title: `Welcome Back, ${employeeName}!`,
          message: `Returned to ${branch.name} at ${timeLabel}. You are now back inside company perimeter.`,
        });

        setTimeout(onClearAlert, 10000);
      }
    }
  }
}
