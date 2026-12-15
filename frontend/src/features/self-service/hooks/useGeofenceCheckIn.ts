import { useState, useCallback, useRef } from "react";
import { distanceMeters, getCurrentPosition } from "@/lib/geo";
import type { BranchGeofence, CheckInStep } from "../types";

interface UseGeofenceCheckInProps {
  branch: BranchGeofence | null;
  branchLoading: boolean;
  onWithinRange: (dist: number, position: GeolocationPosition) => Promise<void> | void;
  showToast: (type: string, message: string) => void;
}

const DEFAULT_RADIUS_M = 100;
const BRANCH_WAIT_INTERVAL_MS = 200;
const BRANCH_WAIT_MAX_ATTEMPTS = 15;

function waitForBranchLoaded(isStillLoading: () => boolean): Promise<void> {
  if (!isStillLoading()) return Promise.resolve();
  return new Promise((resolve) => {
    let attempts = 0;
    const check = () => {
      attempts += 1;
      if (!isStillLoading() || attempts >= BRANCH_WAIT_MAX_ATTEMPTS) {
        resolve();
        return;
      }
      setTimeout(check, BRANCH_WAIT_INTERVAL_MS);
    };
    setTimeout(check, BRANCH_WAIT_INTERVAL_MS);
  });
}

function hasConfiguredCoordinates(
  branch: BranchGeofence | null,
): branch is BranchGeofence & { latitude: number; longitude: number } {
  return Boolean(branch?.latitude && branch?.longitude);
}

function formatMissingBranchMessage(
  branch: BranchGeofence | null,
  action: "check in" | "check out",
): string {
  const branchLabel = branch?.name || "your branch";
  const actionLabel = action === "check in" ? "in" : "out";
  const radius = branch?.geofence_radius_m || DEFAULT_RADIUS_M;
  return `Branch GPS coordinates are not configured for "${branchLabel}". Check-${actionLabel} is strictly restricted to within ${radius}m of the office building. Please contact HR Admin.`;
}

function formatOutsideAreaMessages(
  branchName: string,
  dist: number,
  maxRadius: number,
  accuracy: number,
  action: "check in" | "check out",
): { bannerMessage: string; toastMessage: string } {
  const accuracyNote = accuracy > maxRadius ? ` (Device GPS accuracy ±${accuracy}m)` : "";
  const bannerMessage = `You are ${dist}m away from ${branchName}. You must be within ${maxRadius}m around the building to ${action}.${accuracyNote}`;
  const toastMessage = `📍 Location outside 100m: You are ${dist}m from ${branchName}. Must be within ${maxRadius}m to ${action}.`;
  return { bannerMessage, toastMessage };
}

function formatGeolocationCodeNote(err: unknown): string {
  const geoErr = err as { code?: number; message?: string } | null | undefined;
  if (geoErr?.code != null) {
    const detail = geoErr.message ? `: ${geoErr.message}` : "";
    return ` (code ${geoErr.code}${detail})`;
  }
  return geoErr?.message ? ` (${geoErr.message})` : "";
}

function formatGeolocationError(err: unknown): string {
  const geoErr = err as { code?: number } | null | undefined;
  const codeNote = formatGeolocationCodeNote(err);
  if (geoErr?.code === 1) {
    return `Location access was denied. Please allow location access in your browser to verify you are within 100m of the office building.${codeNote}`;
  }
  return `Couldn't get your GPS location. Please ensure location services are turned ON on your device to verify you are within 100m of the office building.${codeNote}`;
}

export function useGeofenceCheckIn({
  branch,
  branchLoading,
  onWithinRange,
  showToast,
}: Readonly<UseGeofenceCheckInProps>) {
  const [checkInStep, setCheckInStep] = useState<CheckInStep>("idle");
  const [checkInMessage, setCheckInMessage] = useState("");
  const [checkInDistance, setCheckInDistance] = useState<number | null>(null);
  const [checkInAccuracy, setCheckInAccuracy] = useState<number | null>(null);
  const branchLoadingRef = useRef(branchLoading);
  branchLoadingRef.current = branchLoading;

  const resetCheckInFlow = useCallback(() => {
    setCheckInStep("idle");
    setCheckInMessage("");
    setCheckInDistance(null);
    setCheckInAccuracy(null);
  }, []);

  const verifyLocation = useCallback(
    async (
      action: "check in" | "check out" = "check in",
    ): Promise<{ allowed: boolean; distance: number | null; position?: GeolocationPosition }> => {
      await waitForBranchLoaded(() => branchLoadingRef.current);

      if (!hasConfiguredCoordinates(branch)) {
        const msg = formatMissingBranchMessage(branch, action);
        setCheckInMessage(msg);
        setCheckInStep("denied");
        showToast("error", msg);
        return { allowed: false, distance: null };
      }

      setCheckInStep("locating");
      try {
        const pos = await getCurrentPosition();
        const dist = Math.round(distanceMeters(pos.coords.latitude, pos.coords.longitude, branch.latitude, branch.longitude));
        const accuracy = Math.round(pos.coords.accuracy);
        const maxRadius = branch.geofence_radius_m || DEFAULT_RADIUS_M;
        setCheckInDistance(dist);
        setCheckInAccuracy(accuracy);

        if (dist <= maxRadius) {
          setCheckInStep("idle");
          setCheckInMessage("");
          return { allowed: true, distance: dist, position: pos };
        }

        const { bannerMessage, toastMessage } = formatOutsideAreaMessages(branch.name, dist, maxRadius, accuracy, action);
        setCheckInMessage(bannerMessage);
        setCheckInStep("denied");
        showToast("error", toastMessage);
        return { allowed: false, distance: dist };
      } catch (err: unknown) {
        const msg = formatGeolocationError(err);
        setCheckInMessage(msg);
        setCheckInStep("error");
        showToast("error", msg);
        return { allowed: false, distance: null };
      }
    },
    [branch, showToast],
  );

  const requestGeofenceVerification = useCallback(
    async (hasOutsideWork: boolean) => {
      if (hasOutsideWork) {
        showToast("error", "You have an outside work task today. Please check in via Task Management.");
        return;
      }
      const { allowed, distance, position } = await verifyLocation("check in");
      if (allowed && distance != null && position) {
        await onWithinRange(distance, position);
      }
    },
    [verifyLocation, onWithinRange, showToast],
  );

  return {
    checkInStep,
    checkInMessage,
    checkInDistance,
    checkInAccuracy,
    resetCheckInFlow,
    verifyLocation,
    requestGeofenceVerification,
  };
}
