import { badgeStyle, useStatusPreferences, type Status } from "../attendance-logs/components/attendanceStatusPreferences";
import type { CellScheduleData } from "./types";

const statusNames: Partial<Record<CellScheduleData["status"], Status>> = {
  present: "Present", late: "Late", absent: "Absent", no_clock_in: "Miss", off: "Not Working", leave: "Leave",
};

export function useScheduleBadge(cell: CellScheduleData | undefined, holiday: boolean) {
  const preferences = useStatusPreferences();
  if (cell?.isOff || cell?.shiftCode.includes("OFF")) return badgeStyle(preferences["Not Working"]);
  if (cell?.leaveCode) return badgeStyle(preferences.Leave);
  if (holiday) return badgeStyle(preferences.Holiday);
  const status = cell && statusNames[cell.status];
  return status && badgeStyle(preferences[status]);
}
