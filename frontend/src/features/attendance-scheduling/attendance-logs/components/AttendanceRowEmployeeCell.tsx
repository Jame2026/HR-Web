import { columnStyle } from "./recordAppearance";
import { useStatusPreferences } from "./attendanceStatusPreferences";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord, Employee } from "../types";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName, getAttendanceEmployeeInitials } from "../utils/employeeNameUtils";

interface Props {
  record: AttendanceRecord;
  employee?: Employee;
  onSelectRecord: (r: AttendanceRecord) => void;
}

export const AttendanceRowEmployeeCell = memo(function AttendanceRowEmployeeCell({
  record: r,
  employee: emp,
  onSelectRecord,
}: Props) {
  const $ui = useAppUiText();
  const { columns } = useStatusPreferences();
  const rawBio = emp?.biometric_user_id || emp?.employee_code;
  const bName = Array.isArray(emp?.branches)
    ? emp.branches[0]?.name
    : emp?.branches?.name || r.work_location?.name || "";
  const bioId = formatBiometricId(rawBio, bName);
  const empName = getAttendanceEmployeeName(emp);

  return (
    <td className="py-4 px-2 overflow-hidden sm:py-2.5 sm:px-2">
      <div className="flex items-center gap-2 min-w-0">
        <div className="hidden lg:flex w-7 h-7 xl:w-8 xl:h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-foreground items-center justify-center font-bold text-xs shrink-0 overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
          {emp?.avatar_url ? (
            <img src={emp.avatar_url} alt={empName} loading="lazy" decoding="async" className="w-full h-full object-cover" />
          ) : (
            <span>{$ui(getAttendanceEmployeeInitials(emp))}</span>
          )}
        </div>
        <div className="min-w-0 flex-1 flex flex-col justify-center">
          <button
            type="button"
            style={columnStyle(columns?.Employee)}
            onClick={() => onSelectRecord(r)}
            title={empName}
            className="block w-full truncate text-left text-sm font-bold leading-snug text-foreground hover:text-primary hover:underline dark:hover:text-sky-400 cursor-pointer sm:text-xs"
          >
            {empName}
          </button>
          {bioId ? (
            <div className="mt-0.5 hidden sm:block min-w-0">
              <span
                className="inline-flex max-w-full items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-muted text-foreground border border-border"
                title={$ui("Biometric ID: {{value0}}", { value0: (bioId) })}
              >
                <i className="ri-fingerprint-line text-[10.5px] text-primary dark:text-sky-400 shrink-0" />
                <span className="truncate">{bioId}</span>
              </span>
            </div>
          ) : (
            <p className="text-[10px] font-mono text-muted-foreground mt-0.5">—</p>
          )}
        </div>
      </div>
    </td>
  );
});
