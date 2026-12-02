import { useCallback, useRef, useState } from "react";
import { getCurrentPosition } from "@/lib/geo";
import { reverseGeocode } from "../shared/geoUtils";
import {
  describeGeoError,
  hasValidLocation,
  type CapturedLocation,
} from "../shared/checkInFlow";

/**
 * GPS capture for the guided Working Outside flow.
 * Independent of normal attendance: it only reads the browser position and never
 * touches shift, geofence or attendance state.
 */
export function useOutsideGpsCapture() {
  const [location, setLocation] = useState<CapturedLocation | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const capture = useCallback(async () => {
    const id = ++requestId.current;
    setCapturing(true);
    setError(null);
    try {
      const position = await getCurrentPosition();
      if (id !== requestId.current) return;
      const next: CapturedLocation = {
        lat: Number(position.coords.latitude.toFixed(6)),
        lng: Number(position.coords.longitude.toFixed(6)),
        accuracy: Number.isFinite(position.coords.accuracy) ? Math.round(position.coords.accuracy) : null,
        address: null,
      };
      if (!hasValidLocation(next)) {
        setLocation(null);
        setError(describeGeoError({ code: 2 }));
        return;
      }
      setLocation(next);
      // The address is a nicety; a failed lookup must not discard valid coordinates.
      const address = await reverseGeocode(next.lat, next.lng);
      if (id !== requestId.current) return;
      if (address) setLocation((prev) => (prev ? { ...prev, address } : prev));
    } catch (err) {
      if (id !== requestId.current) return;
      setLocation(null);
      setError(describeGeoError(err));
    } finally {
      if (id === requestId.current) setCapturing(false);
    }
  }, []);

  const reset = useCallback(() => {
    requestId.current++;
    setLocation(null);
    setError(null);
    setCapturing(false);
  }, []);

  return { location, capturing, error, capture, reset, setError };
}
