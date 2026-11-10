import React from "react";
import type { MissionRecord } from "../../types";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";
import { formatRequestedOn, formatWeekdayDMY } from "../../utils/missionDateUtils";

interface ViewMissionBasicInfoProps {
  mission: MissionRecord;
}

export const ViewMissionBasicInfo: React.FC<ViewMissionBasicInfoProps> = ({ mission }) => {
  const emp = mission.employees as any;
  const empName = emp ? formatKhmerFullName(emp) : "—";
  const assignedByEmp = (mission as any).assigned_by_employee;
  const requestedByName = assignedByEmp ? formatKhmerFullName(assignedByEmp) : empName;

  const missionType = mission.mission_type || "ចុះពិនិត្យសាខា/Visit Store";

  let periodType = "Daily (Full Day)";
  if (mission.mission_for === "hourly") {
    periodType = "Hourly";
  } else if (mission.mission_for === "half_day") {
    periodType = "Daily (Half Day)";
  }

  const subject = mission.title || "Store audit, QA, and QC";
  const fromDateStr = formatWeekdayDMY(mission.from_date || mission.due_date);
  const toDateStr = formatWeekdayDMY(mission.to_date || mission.from_date || mission.due_date);

  const totalDays = mission.total_days != null ? Number(mission.total_days) : 1;
  const deductionPeriod = `${totalDays} Day${totalDays > 1 ? "s" : ""}`;

  const detail = mission.description || mission.remark || subject;
  const requestedOn = formatRequestedOn(mission.created_at);
  const remark = mission.remark || detail;

  // Status badge
  const rawStatus = (mission.status || "approved").toLowerCase();
  let statusText = "Approved";
  if (rawStatus === "todo") statusText = "Pending";
  else if (rawStatus === "in_progress") statusText = "In Progress";
  else if (rawStatus === "done" || rawStatus === "approved") statusText = "Approved";
  else if (rawStatus === "cancelled") statusText = "Cancelled";

  return (
    <div className="space-y-4 pt-4">
      <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
        MISSION INFO
      </h2>

      <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] gap-y-3 text-xs">
        {/* Mission Type */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">Mission Type</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal">{missionType}</div>

        {/* Period Type */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">Period Type</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal">{periodType}</div>

        {/* Mission Subject */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">Mission Subject</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal">{subject}</div>

        {/* From Date */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">From Date</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal">{fromDateStr}</div>

        {/* To Date */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">To Date</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal">{toDateStr}</div>

        {/* Total Days */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">Total Days</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal">{totalDays}</div>

        {/* Deduction Period */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">Deduction Period</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal">{deductionPeriod}</div>

        {/* Mission Detail */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">Mission Detail</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal whitespace-pre-wrap">{detail}</div>

        {/* Requested on: */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">Requested on:</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal">{requestedOn}</div>

        {/* Requested by: */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">Requested by:</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal">{requestedByName}</div>

        {/* Remark */}
        <div className="text-slate-600 dark:text-slate-400 font-normal">Remark</div>
        <div className="text-slate-800 dark:text-slate-200 font-normal whitespace-pre-wrap">{remark}</div>

        {/* Status */}
        <div className="text-slate-600 dark:text-slate-400 font-normal pt-1">Status</div>
        <div className="pt-1">
          <span className="px-3 py-1 bg-[#06b6d4] text-white text-[11px] font-semibold rounded-xs shadow-2xs inline-block">
            {statusText}
          </span>
        </div>
      </div>
    </div>
  );
};

