import { useMemo, type ReactNode } from "react";
import { MissionDaysContext, missionDayKey, type MissionDayEntry } from "../services/attendanceMissionDays";

/** Makes the loaded mission days available to every attendance row below it. */
export function AttendanceMissionDaysProvider({ days, children }: { days: MissionDayEntry[]; children: ReactNode }) {
  const index = useMemo(() => new Map(days.map((day) => [missionDayKey(day.employeeId, day.date), day])), [days]);
  return <MissionDaysContext.Provider value={index}>{children}</MissionDaysContext.Provider>;
}
