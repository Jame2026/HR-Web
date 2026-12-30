import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/shared/lib/apiClient";

export type EnrollmentStatus = "no_pin" | "not_added" | "waiting" | "on_device" | "ready" | "removing" | "failed";

export interface EnrollmentDevice {
  id: string;
  name: string;
  serial: string;
  bu: string | null;
  kinds: ("face" | "fingerprint")[];
  connection_status: "off" | "waiting" | "online" | "offline";
  ready: number;
  employees: number;
}

export interface EnrollmentRow {
  id: string;
  name: string;
  kh_name: string | null;
  code: string | null;
  department: string | null;
  pin: string | null;
  active: boolean;
  other_bu: string | null;
  status: EnrollmentStatus;
  error: string | null;
}

export interface EnrollmentOverview {
  devices: EnrollmentDevice[];
  selected_id: string | null;
  rows: EnrollmentRow[];
  without_pin: number;
}

const REFRESH_MS = 30_000;

/** Reads the page for one device and keeps it current without clearing what is on screen. */
export function useEnrollments(deviceId: string) {
  const [data, setData] = useState<EnrollmentOverview>();
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const next = await api.get<EnrollmentOverview>(`/terminal/enrollments${deviceId ? `?deviceId=${encodeURIComponent(deviceId)}` : ""}`);
      // An older answer for another device must not replace the newer one.
      if (request !== latest.current) return;
      setData(next);
      setFailed(false);
    } catch {
      if (request === latest.current) setFailed(true);
    }
  }, [deviceId]);

  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => void reload(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [reload]);

  return { data, failed, reload };
}
