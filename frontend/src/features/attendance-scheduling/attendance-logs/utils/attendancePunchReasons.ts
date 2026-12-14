import { parseAttendanceNote } from "@/features/self-service/components/attendance/attendanceNote";

/** Older records identify corrected punches through their separate remark labels. */
export function attendanceRequestedPunches(notes?: string | null): { clockIn: boolean; clockOut: boolean } {
  const result = { clockIn: false, clockOut: false };
  for (const correction of (notes || "").split("[Time Request]").slice(1)) {
    const punches = /(?:^|\|)\s*Punches:\s*(both|in|out|none)\b/.exec(correction)?.[1];
    if (punches) {
      result.clockIn ||= punches === "in" || punches === "both";
      result.clockOut ||= punches === "out" || punches === "both";
    } else {
      const reason = correction.split("Reason:")[1]?.split(" | ")[0] || "";
      const hasIn = /Clock In:/i.test(reason);
      const hasOut = /Clock Out:/i.test(reason);
      result.clockIn ||= hasIn;
      result.clockOut ||= hasOut;
    }
  }
  return result;
}

/** Keep the latest saved remark for each punch, including separate corrections. */
export function attendancePunchReasons(notes?: string | null): { clockIn: string; clockOut: string } {
  if (!notes) return { clockIn: "", clockOut: "" };
  const parsed = parseAttendanceNote(notes.split("[Time Request]")[0], true);
  const result = { clockIn: parsed?.late || parsed?.note || "", clockOut: parsed?.early || parsed?.note || "" };
  for (const correction of notes.split("[Time Request]").slice(1)) {
    if (!correction.includes("Reason:")) continue;
    const reason = correction.slice(correction.indexOf("Reason:") + 7).split(" | ")[0].trim().replace(/^\(/, "").replace(/\)$/, "");
    const clockIn = /Clock In:\s*([\s\S]*?)(?=Clock Out:|$)/i.exec(reason);
    const clockOut = /Clock Out:\s*([\s\S]*?)(?=Clock In:|$)/i.exec(reason);
    const punches = /(?:^|\|)\s*Punches:\s*(both|in|out|none)\b/.exec(correction)?.[1];
    if (punches) {
      if (punches === "in" || punches === "both") result.clockIn = (clockIn || clockOut) ? clockIn?.[1]?.trim() || "" : reason;
      if (punches === "out" || punches === "both") result.clockOut = (clockIn || clockOut) ? clockOut?.[1]?.trim() || "" : reason;
    } else if (clockIn || clockOut) {
      if (clockIn) result.clockIn = clockIn[1].trim();
      if (clockOut) result.clockOut = clockOut[1].trim();
    } else {
      result.clockIn = reason;
      result.clockOut = reason;
    }
  }
  return result;
}
