import { createContext, useContext } from "react";

/** One employee's mission on one day, from the attendance API (`missionDays`). */
export interface MissionDayEntry {
  employeeId: string;
  date: string;
  missionId: string;
  /** Tag shown in the Status column: always OBT for a mission. */
  typeCode: string;
  typeName: string;
  title: string;
  status: "approved" | "pending";
  missionFor: string;
  fromTime: string | null;
  toTime: string | null;
}

export const missionDayKey = (employeeId: string, date: string) => `${employeeId}_${date}`;

/** Mission days by employee and date; filled by AttendanceMissionDaysProvider. */
export const MissionDaysContext = createContext<Map<string, MissionDayEntry>>(new Map());

/** The mission an employee is on that day, if any. */
export function useMissionDay(employeeId: string | undefined, date: string): MissionDayEntry | null {
  const index = useContext(MissionDaysContext);
  return employeeId ? index.get(missionDayKey(employeeId, date)) ?? null : null;
}
