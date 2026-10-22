import React from "react";
import type { WorkScheduleSettings } from "@/lib/workSchedule";
import { AttendanceRecordRow } from "../attendance/AttendanceRecordRow";

interface AttendanceRecord {
  id: string;
  employee_id?: string;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: string;
  late_minutes: number;
  early_leave_minutes?: number;
  hours_worked?: number | null;
  notes: string | null;
  created_at?: string;
}

interface AttendanceHistoryCardProps {
  records: AttendanceRecord[];
  today: string;
  totalHours: number;
  totalHoursFormatted?: string;
  scheduleSettings: WorkScheduleSettings;
  getStatusColor?: (status: string) => string;
}

export function AttendanceHistoryCard({
  records,
  today,
  totalHours,
  totalHoursFormatted,
}: AttendanceHistoryCardProps) {
  const displayTotal = totalHoursFormatted || `${totalHours.toFixed(1)}h`;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-2xs overflow-hidden">
      <div className="bg-slate-100/80 dark:bg-slate-800 px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
          Daily Attendance Records
        </span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {displayTotal} total
          </span>
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full">
            {records.length}
          </span>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-slate-400 dark:text-slate-500 text-center p-6">
          <i className="ri-fingerprint-line text-2xl mb-1.5 text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">No attendance records found</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">No clock-in/out records for this period.</p>
        </div>
      ) : (
        <>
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
              <AttendanceRecordRow key={r.id} record={r} isToday={r.date === today} />
            ))}
          </div>
        </>
      )}

    </div>
  );
}
