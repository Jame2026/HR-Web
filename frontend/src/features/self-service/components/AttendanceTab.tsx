import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, useMemo } from "react";
import { CreateTimeLogForm } from "@/features/attendance-scheduling";
import { usePermissions } from "@/features/auth";
import type { Employee } from "../types";
import { useAttendanceTabRecords } from "../hooks/useAttendanceTabRecords";
import { AttendanceRecordRow } from "./attendance/AttendanceRecordRow";
import { AttendanceStatsSummary } from "./attendance/AttendanceStatsSummary";
import { asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";

interface Props {
  employeeId: string;
  employee?: Employee;
}

const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export default function AttendanceTab({ employeeId, employee }: Props) {
  const $ui = useAppUiText();
  const { isAdmin, isSuperAdmin, isBranchAdmin, isLineManager, isChairperson, isEmployee, can } = usePermissions();
  const canLogManualTime = !isEmployee && (isAdmin || isSuperAdmin || isBranchAdmin || isLineManager || isChairperson || can("attendance"));

  const [showTimeLogForm, setShowTimeLogForm] = useState(false);
  const [workLocations, setWorkLocations] = useState<any[]>([]);
  const [filterMonth, setFilterMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  const { records, loading, fetchRecords, stats, totalHoursFormatted } = useAttendanceTabRecords({
    employeeId,
    filterMonth,
  });

  useEffect(() => {
    asResult(api.get<any[]>("/reference/work-locations"))
      .then(({ data }) => {
        if (data) setWorkLocations(data);
      });
  }, []);

  const monthOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      opts.push({ value: val, label: `${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}` });
    }
    return opts;
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-7 h-7 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (showTimeLogForm && canLogManualTime) {
    const formattedEmp = employee ? [{ ...employee }] : [];
    return (
      <CreateTimeLogForm
        onBack={() => setShowTimeLogForm(false)}
        employees={formattedEmp as any}
        workLocations={workLocations}
        initialEmployeeId={employeeId}
        isEmployeeFixed={true}
        onSaved={fetchRecords}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Month filter & Actions (Desktop/Tablet only) */}
      <div className="hidden sm:flex sm:flex-row sm:items-center justify-between gap-2.5 pb-1">
        <div className="flex items-center gap-1.5">
          <i className="ri-calendar-check-line text-muted-foreground text-sm" />
          <span className="text-sm font-bold text-foreground tracking-tight">{$ui("Attendance Log")}</span>
        </div>
        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <div className="relative flex-1 sm:flex-initial">
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="w-full appearance-none pl-3 pr-7 py-1.5 border border-border rounded-lg text-xs bg-white text-foreground font-medium focus:outline-none focus:border-primary dark:focus:border-blue-500 cursor-pointer shadow-2xs"
            >
              {monthOptions.map((o) => (
                <option key={o.value} value={o.value}>{$ui(o.label)}</option>
              ))}
            </select>
            <i className="ri-arrow-down-s-line absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
          </div>
          {canLogManualTime && (
            <button
              type="button"
              onClick={() => setShowTimeLogForm(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-primary dark:bg-blue-600 hover:bg-primary dark:hover:bg-blue-500 text-primary-foreground rounded-lg text-xs font-semibold shadow-2xs cursor-pointer active:scale-98 shrink-0"
            >
              <i className="ri-add-line text-xs" />
              <span>{$ui("Time Log")}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Metric Grid */}
      <AttendanceStatsSummary
        ontimeCount={stats.ontime}
        lateCount={stats.late}
        absentCount={stats.absent}
        totalHoursFormatted={totalHoursFormatted}
      />

      {/* Records List */}
      {records.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 bg-white rounded-xl text-muted-foreground border border-border p-6 text-center shadow-2xs">
          <i className="ri-fingerprint-line text-2xl mb-1.5 text-slate-300 dark:text-foreground" />
          <p className="text-xs font-semibold text-foreground">{$ui("No attendance records found")}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("No clock-in/out records for")}{" "}{filterMonth}.</p>
        </div>
      ) : (
        <div className="bg-white border border-border rounded-xl overflow-hidden shadow-2xs">
          <div className="bg-muted px-4 py-2.5 border-b border-border flex items-center justify-between">
            <span className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Daily Attendance Records")}</span>
            <span className="text-xs font-bold text-foreground bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full">
              {records.length}
            </span>
          </div>

          {/* Table Column Headers (Desktop/Tablet) */}
          <div className="hidden sm:grid grid-cols-[1.5fr_1.3fr_1.3fr_1.1fr_1.8fr] gap-3 px-4 py-2.5 bg-muted border-b border-border text-[10.5px] font-bold text-muted-foreground uppercase tracking-wider">
            <span>{$ui("Date")}</span>
            <span>{$ui("Check In")}</span>
            <span>{$ui("Check Out")}</span>
            <span>{$ui("Hours")}</span>
            <span>{$ui("Status & Reason")}</span>
          </div>

          <div className="divide-y divide-border">
            {records.map((r) => (
              <AttendanceRecordRow key={r.id} record={r} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
