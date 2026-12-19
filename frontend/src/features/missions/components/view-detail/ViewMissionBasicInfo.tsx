import { approvalDecisionRows } from "@/shared/lib/approvalExport";
import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MissionRecord } from "../../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { formatRequestedOn, formatWeekdayDMY } from "../../utils/missionDateUtils";
import { MissionStatusBadge } from "../table/MissionStatusBadge";
import { MissionGroupStatus } from "../table/MissionGroupStatus";

interface ViewMissionBasicInfoProps {
  mission: MissionRecord;
  /** Every employee's record of the mission; the status then sums them up, as in the list. */
  members?: MissionRecord[];
}

export const ViewMissionBasicInfo: React.FC<ViewMissionBasicInfoProps> = ({ mission, members }) => {
  const $ui = useAppUiText();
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
  const decisions = approvalDecisionRows(mission.export_approvals);

  return (
    <div className="space-y-4 pt-4">
      <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("MISSION INFO")}</h2>

      <div className="grid grid-cols-[160px_1fr] sm:grid-cols-[200px_1fr] gap-y-3 text-xs">
        {/* Mission Type */}
        <div className="text-foreground font-normal">{$ui("Mission Type")}</div>
        <div className="text-foreground font-normal">{missionType}</div>

        {/* Period Type */}
        <div className="text-foreground font-normal">{$ui("Period Type")}</div>
        <div className="text-foreground font-normal">{periodType}</div>

        {/* Mission Subject */}
        <div className="text-foreground font-normal">{$ui("Mission Subject")}</div>
        <div className="text-foreground font-normal">{subject}</div>

        {/* From Date */}
        <div className="text-foreground font-normal">{$ui("From Date")}</div>
        <div className="text-foreground font-normal">{fromDateStr}</div>

        {/* To Date */}
        <div className="text-foreground font-normal">{$ui("To Date")}</div>
        <div className="text-foreground font-normal">{toDateStr}</div>

        {/* Total Days */}
        <div className="text-foreground font-normal">{$ui("Total Days")}</div>
        <div className="text-foreground font-normal">{totalDays}</div>

        {/* Deduction Period */}
        <div className="text-foreground font-normal">{$ui("Deduction Period")}</div>
        <div className="text-foreground font-normal">{deductionPeriod}</div>

        {/* Mission Detail */}
        <div className="text-foreground font-normal">{$ui("Mission Detail")}</div>
        <div className="text-foreground font-normal whitespace-pre-wrap">{detail}</div>

        {/* Requested on: */}
        <div className="text-foreground font-normal">{$ui("Requested on:")}</div>
        <div className="text-foreground font-normal">{requestedOn}</div>

        {/* Requested by: */}
        <div className="text-foreground font-normal">{$ui("Requested by:")}</div>
        <div className="text-foreground font-normal">{requestedByName}</div>

        {/* Remark */}
        <div className="text-foreground font-normal">{$ui("Remark")}</div>
        <div className="text-foreground font-normal whitespace-pre-wrap">{remark}</div>

        {/* Status */}
        <div className="text-foreground font-normal pt-1">{$ui("Status")}</div>
        <div className="pt-1">
          {members && members.length > 0
            ? <MissionGroupStatus members={members} />
            : <MissionStatusBadge status={mission.status} managedByGlobalApproval={mission.managed_by_global_approval} />}
        </div>
        {decisions.map(({ role, name, status, actionAt }, index) => (
          <React.Fragment key={`${role}-${index}`}>
            <div className="text-muted-foreground">{$ui(status === "Rejected" ? "Rejected by" : "Approved by")}</div>
            <div>
              {name} <span className="text-muted-foreground">({$ui(role)})</span>
              {actionAt && <time className="ml-2 text-muted-foreground" dateTime={actionAt}>
                · {new Date(actionAt).toLocaleString(getUiLocale("en-GB"), {
                  timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "2-digit", year: "numeric",
                  hour: "2-digit", minute: "2-digit", hour12: true,
                })}
              </time>}
            </div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

