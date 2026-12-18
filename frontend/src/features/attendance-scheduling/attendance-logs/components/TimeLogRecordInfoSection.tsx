import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, type ReactNode } from "react";
import type { AttendanceRecord } from "../types";
import { STATUS_CONFIG } from "../constants";
import { parseAttendanceNote } from "@/features/self-service/components/attendance/attendanceNote";

interface Props {
  record: AttendanceRecord;
  deviceName: string;
  site: string;
  formattedLogDate: string;
  punchInTime: string | null;
  punchOutTime: string | null;
}

export const TimeLogRecordInfoSection = memo(function TimeLogRecordInfoSection({
  record: r,
  deviceName,
  site,
  formattedLogDate,
  punchInTime,
  punchOutTime,
}: Props) {
  const $ui = useAppUiText();
  const statusCfg = r.status ? STATUS_CONFIG[r.status.toLowerCase()] : null;
  // The backend stores its audit trail in the same notes column; show only what the employee typed.
  const noteParts = parseAttendanceNote(r.notes, r.late_minutes > 0, {
    outsideReason: r.workingOutsideReason ?? null,
  });
  const remarkLines = [
    noteParts?.late && { label: "Late reason:", text: noteParts.late },
    noteParts?.early && { label: "Early checkout reason:", text: noteParts.early },
    noteParts?.outside && { label: "Working Outside:", text: noteParts.outside },
    noteParts?.note && { label: "Note:", text: noteParts.note },
  ].filter(Boolean) as Array<{ label: string; text: string }>;

  let statusBadge: ReactNode;
  if (statusCfg && statusCfg.label !== "Present") {
    statusBadge = (
      <span
        className={`px-2 py-0.5 rounded ${statusCfg.bg} ${statusCfg.text} ${statusCfg.border} border font-bold text-[10px] shadow-2xs uppercase inline-flex items-center gap-1`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
        {$ui(statusCfg.label)}
      </span>
    );
  } else if (r.clock_in && !["ontime", "present"].includes(r.status?.toLowerCase() || "")) {
    statusBadge = (
      <span className="px-2 py-0.5 rounded bg-emerald-500 text-white font-bold text-[10px] shadow-2xs uppercase">
        {r.status}
      </span>
    );
  } else {
    statusBadge = (
      <span className="px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border font-bold text-[10px] shadow-2xs uppercase">
        {r.status || $ui("Not Checked In")}
      </span>
    );
  }

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold text-primary dark:text-sky-400 uppercase tracking-wider">{$ui("TIME LOG INFO")}</h3>

      <div className="bg-white border border-border rounded-2xl p-6 shadow-2xs">
        <div className="divide-y divide-border text-xs">
          <div className="py-2.5 flex items-center">
            <span className="w-36 text-muted-foreground font-medium">{$ui("Device Name")}</span>
            <span className="font-semibold text-foreground">{deviceName}</span>
          </div>

          <div className="py-2.5 flex items-center">
            <span className="w-36 text-muted-foreground font-medium">{$ui("Log Type")}</span>
            <span className="font-semibold text-foreground">
              {punchInTime || punchOutTime ? $ui("Standalone Terminal") : $ui("No punch recorded")}
            </span>
          </div>

          <div className="py-2.5 flex items-center">
            <span className="w-36 text-muted-foreground font-medium">{$ui("Log Site")}</span>
            <span className="font-semibold text-foreground">{site}</span>
          </div>

          <div className="py-2.5 flex items-center">
            <span className="w-36 text-muted-foreground font-medium">{$ui("Date")}</span>
            <span className="font-semibold text-foreground">
              {formattedLogDate}
            </span>
          </div>

          <div className="py-2.5 flex items-center">
            <span className="w-36 text-muted-foreground font-medium">{$ui("Time Log")}</span>
            <div className="flex items-center gap-3">
              {punchInTime ? (
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-foreground">{punchInTime}</span>
                  <span className="px-1.5 py-0.5 bg-muted border border-border text-foreground text-[10px] rounded font-semibold">{$ui("Time In")}</span>
                </div>
              ) : (
                <span className="text-muted-foreground font-medium italic text-[11px]">{$ui("Not checked in yet (No punch log)")}</span>
              )}

              {punchOutTime && (
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-foreground">
                    {punchOutTime}
                  </span>
                  <span className="px-1.5 py-0.5 bg-muted border border-border text-foreground text-[10px] rounded font-semibold">{$ui("Time Out")}</span>
                </div>
              )}
            </div>
          </div>

          <div className="py-2.5 flex items-start">
            <span className="w-36 shrink-0 text-muted-foreground font-medium">{$ui("Remark")}</span>
            <span className="min-w-0 font-medium text-foreground">
              {remarkLines.length > 0 ? (
                remarkLines.map((line) => (
                  <span key={line.label} className="block break-words">
                    <span className="font-normal text-muted-foreground">{$ui(line.label)} </span>
                    {line.text}
                  </span>
                ))
              ) : (
                "—"
              )}
            </span>
          </div>

          <div className="py-2.5 flex items-center">
            <span className="w-36 text-muted-foreground font-medium">{$ui("Status")}</span>
            {statusBadge}
          </div>
        </div>
      </div>
    </div>
  );
});
