import { useCallback, useRef, useState } from "react";
import { uploadFileToS3 } from "@/lib/s3-storage";
import {
  checkInOutsideWork,
  checkOutOutsideWork,
  finishWorkdayOutside,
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
  employeeId?: string | null;
}

export interface OutsideCheckOutPayload {
  location: CapturedLocation;
  recordId: string; reason?: string; attachment?: File;
}

function buildCheckInIdentity(
  employeeCode?: string | null,
  employeeId?: string | null,
): { employee_code?: string; employee_id?: string } {
  if (employeeCode) return { employee_code: employeeCode };
  if (employeeId) return { employee_id: employeeId };
  return {};
}

export function useOutsideCheckInOut() {
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const checkIn = useCallback(async ({ location, reason, attachment, employeeCode, employeeId }: OutsideCheckInPayload) => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      setUploadProgress("Uploading attachment…");
      const uploaded = await uploadFileToS3(attachment, { purpose: "working-outside", ownerId: employeeId || undefined });
      setUploadProgress("Recording check-in…");
      const record = await checkInOutsideWork({
        ...buildCheckInIdentity(employeeCode, employeeId),
        reason: normalizeReason(reason),
        attachment: { name: attachment.name, url: uploaded.url },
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

  const checkOut = useCallback(async ({ location, recordId, reason, attachment }: OutsideCheckOutPayload) => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const evidence = attachment ? await uploadFileToS3(attachment, { purpose: 'working-outside' }) : null;
      const record = await checkOutOutsideWork({
        ...(evidence && attachment ? { attachment: { name: attachment.name, url: evidence.url }, reason: normalizeReason(reason || '') } : {}),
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

  const finishDayOutside = useCallback(async ({ location, reason, attachment }: {
    location: CapturedLocation; reason: string; attachment: File;
  }) => {
    if (inFlight.current) return null;
    inFlight.current = true; setSubmitting(true); setError(null);
    try {
      if (location.accuracy == null || !Number.isFinite(location.accuracy)) throw new Error('Capture a GPS location with accuracy before checking out.');
      setUploadProgress('Uploading attachment…');
      const uploaded = await uploadFileToS3(attachment, { purpose: 'working-outside' });
      setUploadProgress('Recording checkout…');
      return await finishWorkdayOutside({ latitude: location.lat, longitude: location.lng, accuracy: location.accuracy,
        address: location.address, reason: normalizeReason(reason), attachment: { name: attachment.name, url: uploaded.url },
      });
    } catch (err: any) { setError(err?.message || "Couldn't check out. Please try again."); return null; }
    finally { inFlight.current = false; setSubmitting(false); setUploadProgress(null); }
  }, []);
  return { submitting, uploadProgress, error, setError, checkIn, checkOut, finishDayOutside };
}

export { normalizeReason };
