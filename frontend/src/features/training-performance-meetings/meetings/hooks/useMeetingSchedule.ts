import { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import type { DayHours } from "../components/day";

const FALLBACK: DayHours = { startTime: "08:00", endTime: "18:00", timezone: "Asia/Phnom_Penh" };

/** Working hours and time zone of the company, with a safe default. */
export function useMeetingSchedule(): DayHours {
  const [hours, setHours] = useState(FALLBACK);
  useEffect(() => {
    let active = true;
    api.get<Partial<DayHours> | null>("/meetings-training/meeting-rooms/schedule")
      .then((data) => {
        if (!active || !data) return;
        setHours({
          startTime: data.startTime || FALLBACK.startTime,
          endTime: data.endTime || FALLBACK.endTime,
          timezone: data.timezone || FALLBACK.timezone,
        });
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  return hours;
}
