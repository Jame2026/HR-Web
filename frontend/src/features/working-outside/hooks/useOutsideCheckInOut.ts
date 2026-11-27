import { useCallback, useRef, useState } from "react";
import { uploadFileToS3 } from "@/lib/s3-storage";
import {
  checkInOutsideWork,
  checkOutOutsideWork,
} from "../services/outsideWorkService";
import {
  normalizeReason,
  type CapturedLocation,
} from "../shared/checkInFlow";

export interface OutsideCheckInPayload {
  location: CapturedLocation;
  reason: string;
  attachment: File;
  employeeCode?: string | null;
}

export interface OutsideCheckOutPayload {
  location: CapturedLocation;
  recordId: string;
}

/**
 * Sends outside-work punches to the dedicated endpoints. The backend synchronizes
 * daily attendance while preserving an existing office check-in. Ending an outside
 * session through this form leaves daily attendance checkout to a separate action.
 */
export function useOutsideCheckInOut() {
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A ref guard blocks a double submit that slips in before React re-renders `submitting`.
  const inFlight = useRef(false);

  const checkIn = useCallback(async ({ location, reason, attachment, employeeCode }: OutsideCheckInPayload) => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      setUploadProgress("Uploading attachment…");
      const uploaded = await uploadFileToS3(attachment, "working-outside/check-in");
      setUploadProgress("Recording check-in…");
      const record = await checkInOutsideWork({
        ...(employeeCode ? { employee_code: employeeCode } : {}),
        reason: normalizeReason(reason),
        latitude: location.lat,
        longitude: location.lng,
        accuracy_m: location.accuracy,
        address: location.address,
        image_url: attachment.type.startsWith("image/") ? uploaded.url : null,
        media_urls: [uploaded.url],
      });
      return record;
    } catch (err: any) {
      setError(err?.message || "Couldn't check in. Please try again.");
      return null;
    } finally {
      inFlight.current = false;
      setSubmitting(false);
      setUploadProgress(null);
    }
  }, []);

  const checkOut = useCallback(async ({ location, recordId }: OutsideCheckOutPayload) => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const record = await checkOutOutsideWork({
        record_id: recordId,
        latitude: location.lat,
        longitude: location.lng,
        accuracy_m: location.accuracy,
        address: location.address,
      });
      return record;
    } catch (err: any) {
      setError(err?.message || "Couldn't check out. Please try again.");
      return null;
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }, []);

  return { submitting, uploadProgress, error, setError, checkIn, checkOut };
}

export { normalizeReason };
