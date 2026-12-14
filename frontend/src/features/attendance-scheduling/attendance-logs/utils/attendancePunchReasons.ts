import { parseAttendanceNote } from "@/features/self-service/components/attendance/attendanceNote";

/** Read the latest correction reason and keep each punch's remark separate. */
export function attendancePunchReasons(notes?: string | null): { clockIn: string; clockOut: string } {
  if (!notes) return { clockIn: "", clockOut: "" };
  const latest = notes.split("[Time Request]").at(-1) || "";
  if (notes.includes("[Time Request]") && latest.includes("Reason:")) {
    const reason = latest.slice(latest.indexOf("Reason:") + 7).split(" | ")[0].trim().replace(/^\(/, "").replace(/\)$/, "");
    const clockIn = /Clock In:\s*([\s\S]*?)(?=Clock Out:|$)/i.exec(reason)?.[1]?.trim() || "";
    const clockOut = /Clock Out:\s*([\s\S]*?)(?=Clock In:|$)/i.exec(reason)?.[1]?.trim() || "";
    return /Clock (In|Out):/i.test(reason) ? { clockIn, clockOut } : { clockIn: reason, clockOut: reason };
  }
  const parsed = parseAttendanceNote(notes, true);
  return { clockIn: parsed?.late || parsed?.note || "", clockOut: parsed?.early || parsed?.note || "" };
}
