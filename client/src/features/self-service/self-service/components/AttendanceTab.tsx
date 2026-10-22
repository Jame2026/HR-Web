import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { CreateTimeLogForm } from "@/features/time-attendance/attendance/components/CreateTimeLogForm";
import { usePermissions } from "@/hooks/usePermissions";
import type { Employee } from "../types";
import { useAttendanceTabRecords } from "../hooks/useAttendanceTabRecords";
import { AttendanceRecordRow } from "./attendance/AttendanceRecordRow";
import { AttendanceStatsSummary } from "./attendance/AttendanceStatsSummary";

interface Props {
  employeeId: string;
  employee?: Employee;
}

const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export default function AttendanceTab({ employeeId, employee }: Props) {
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
    supabase
      .from("work_locations")
      .select("id, branch_id, name, description, is_default, work_start_time, work_end_time, break_start_time, break_end_time, is_four_punch_enabled")
      .is("deleted_at", null)
      .order("is_default", { ascending: false })
      .order("name")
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
        <div className="w-7 h-7 border-2 border-[#253C7D] border-t-transparent rounded-full animate-spin" />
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
          <i className="ri-calendar-check-line text-slate-500 dark:text-slate-400 text-sm" />
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">Attendance Log</span>
        </div>
        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <div className="relative flex-1 sm:flex-initial">
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="w-full appearance-none pl-3 pr-7 py-1.5 border border-slate-200/90 dark:border-slate-800 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:border-[#253C7D] dark:focus:border-blue-500 cursor-pointer shadow-2xs"
            >
              {monthOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <i className="ri-arrow-down-s-line absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-xs pointer-events-none" />
          </div>
          {canLogManualTime && (
            <button
              type="button"
              onClick={() => setShowTimeLogForm(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#253C7D] dark:bg-blue-600 hover:bg-[#1E3064] dark:hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow-2xs cursor-pointer active:scale-98 shrink-0"
            >
              <i className="ri-add-line text-xs" />
              <span>Time Log</span>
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
        <div className="flex flex-col items-center justify-center py-12 bg-white dark:bg-slate-900 rounded-xl text-slate-400 dark:text-slate-500 border border-slate-200/80 dark:border-slate-800 p-6 text-center shadow-2xs">
          <i className="ri-fingerprint-line text-2xl mb-1.5 text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">No attendance records found</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">No clock-in/out records for {filterMonth}.</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
          <div className="bg-slate-100/80 dark:bg-slate-800 px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
              Daily Attendance Records
            </span>
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full">
              {records.length}
            </span>
          </div>

          {/* Table Column Headers (Desktop/Tablet) */}
          <div className="hidden sm:grid grid-cols-[1.5fr_1.3fr_1.3fr_1.1fr_1.8fr] gap-3 px-4 py-2.5 bg-slate-50/70 dark:bg-slate-800/70 border-b border-slate-100 dark:border-slate-800 text-[10.5px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            <span>Date</span>
            <span>Check In</span>
            <span>Check Out</span>
            <span>Hours</span>
            <span>Status & Reason</span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {records.map((r) => (
              <AttendanceRecordRow key={r.id} record={r} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}