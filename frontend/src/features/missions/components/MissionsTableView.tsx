import { useRecordColumns } from "@/features/attendance-scheduling/attendance-logs/components/requestAppearance";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { MissionRecord } from "../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { EmployeeAvatar } from "@/features/leave-holidays/leave/components/requests/EmployeeAvatar";
import { formatDMY, formatRequestedOn, getCalendarDays } from "../utils/missionDateUtils";
import { MissionGroupStatus } from "./table/MissionGroupStatus";
import { MissionActionMenu } from "./table/MissionActionMenu";
import { MissionDecisionDialog, type MissionDecision } from "./table/MissionDecisionDialog";
import { MissionStatus } from "../constants";
import { missionsForAction } from "../utils/missionActions";
import type { MissionGroup } from "../utils/missionGroups";

export interface MissionsTableViewProps {
  /** One row per mission; a mission saved for several employees is one group. */
  groups: MissionGroup[];
  onSelectMission: (m: MissionRecord) => void;
  /** Approve, reject, void or delete with the reason typed in the dialog; throws to keep the dialog open. */
  onDecision: (missions: MissionRecord[], action: MissionDecision, remark: string) => Promise<void>;
  /** Position of the first row in the filtered list, so page 2 starts at 11. */
  rowOffset?: number;
}

/** Same header and cell styles as the Leave requests table. */
const headerCell =
  "whitespace-nowrap px-3.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748B] select-none";
const cell = "px-3.5 py-3 align-middle";

const MISSION_FOR_LABELS: Record<string, string> = { daily: "Full Day", hourly: "Hourly", half_day: "Half Day" };

/** "1 day", "3 days", "0.5 day" plus the time window for hourly / half-day missions. */
function durationLine(mission: MissionRecord, $ui: ReturnType<typeof useAppUiText>): string {
  const days = getCalendarDays(mission.from_date || mission.due_date, mission.to_date || mission.due_date);
  const isPartDay = mission.mission_for === "hourly" || mission.mission_for === "half_day";
  let dayText: string;
  if (mission.mission_for === "half_day") {
    dayText = $ui("0.5 day");
  } else if (days === 1) {
    dayText = $ui("1 day");
  } else {
    dayText = $ui("{{value0}} days", { value0: days });
  }
  const time = isPartDay && mission.from_time && mission.to_time
    ? ` · ${mission.from_time.slice(0, 5)} – ${mission.to_time.slice(0, 5)}`
    : "";
  return `${dayText}${time}`;
}

export const MissionsTableView: React.FC<MissionsTableViewProps> = ({
  groups,
  onSelectMission,
  onDecision,
  rowOffset = 0,
}) => {
  const $ui = useAppUiText();
  const { columnProps, headingText } = useRecordColumns();
  const [decision, setDecision] = useState<{ id: string; missions: MissionRecord[]; action: MissionDecision } | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const confirmDecision = async (remark: string) => {
    if (!decision) return;
    setActioningId(decision.id);
    try {
      await onDecision(decision.missions, decision.action, remark);
    } finally {
      setActioningId(null);
    }
  };

  return (
    <div className="min-h-[220px] overflow-x-auto">
        <table className="w-full min-w-[1040px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-white">
              <th {...columnProps("No.")} className={`${headerCell} w-14`}>{headingText("No.")}</th>
              <th {...columnProps("Employee")} className={`${headerCell} min-w-[200px]`}>{headingText("Employee")}</th>
              <th {...columnProps("Mission Type")} className={`${headerCell} min-w-[170px]`}>{headingText("Mission Type")}</th>
              <th {...columnProps("Date")} className={`${headerCell} min-w-[160px]`}>{headingText("Date")}</th>
              <th {...columnProps("Subject")} className={`${headerCell} min-w-[200px]`}>{headingText("Subject")}</th>
              <th {...columnProps("Remark")} className={`${headerCell} min-w-[160px]`}>{headingText("Remark")}</th>
              <th {...columnProps("Status")} className={`${headerCell} w-36 text-center`}>{headingText("Status")}</th>
              <th className="w-16 px-2 py-3">
                <span className="sr-only">{$ui("Actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {groups.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-16 text-center text-xs font-medium text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <i className="ri-inbox-line text-3xl text-slate-300" aria-hidden="true" />
                    <span>{$ui("No records found")}</span>
                  </div>
                </td>
              </tr>
            ) : (
              groups.map(({ id: groupId, lead: mission, members }, index) => {
                const mainEmployee = mission.employees;
                const employeeCount = mission.mission_employee_count ?? new Set(
                  members.flatMap(member => [member.assigned_to, ...(member.team_employee_ids ?? [])]).filter(Boolean)
                ).size;
                const dateRange =
                  mission.from_date && mission.to_date && mission.from_date !== mission.to_date
                    ? `${formatDMY(mission.from_date)} – ${formatDMY(mission.to_date)}`
                    : formatDMY(mission.from_date || mission.to_date || mission.due_date);
                const requestedOn = formatRequestedOn(mission.created_at);
                const remark = mission.remark?.trim() || "";
                const pending = members.filter(member => member.status === MissionStatus.PendingApproval);
                const approvers = pending.length ? pending : members;
                const approverNames = [...new Set(approvers.flatMap(member => member.approval_approver_names ?? []))].join(", ");
                const approverLabel = pending.length && approverNames
                  ? $ui("Waiting for {{name}}", { name: approverNames })
                  : approverNames;

                return (
                  <tr
                    key={groupId}
                    className="border-b border-[#EEF2F6] transition-colors last:border-0 hover:bg-[#F8FAFC]"
                  >
                    <td {...columnProps("No.")} className={`${cell} text-xs tabular-nums text-[#64748B]`}>{rowOffset + index + 1}</td>

                    <td {...columnProps("Employee")} className={cell}>
                      <div className="flex items-center gap-2.5">
                        <EmployeeAvatar employee={mainEmployee} size={34} />
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-semibold text-[#0F172A]">{formatKhmerFullName(mainEmployee)}</div>
                          <button
                            type="button"
                            onClick={() => onSelectMission(mission)}
                            className="mt-0.5 inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                          >
                            <i className="ri-group-line" aria-hidden="true" />
                            {$ui("View team ({{value0}})", { value0: employeeCount })}
                          </button>
                        </div>
                      </div>
                    </td>

                    <td {...columnProps("Mission Type")} className={cell}>
                      <div className="flex items-center gap-2">
                        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-[2px] bg-[#0284C7]" />
                        <span className="text-[13px] font-medium text-[#0F172A]">{mission.mission_type || $ui("Official Mission")}</span>
                      </div>
                      <p className="mt-0.5 pl-4 text-[11px] text-[#64748B]">{$ui(MISSION_FOR_LABELS[mission.mission_for || "daily"] || "Full Day")}</p>
                    </td>

                    <td {...columnProps("Date")} className={`${cell} whitespace-nowrap`}>
                      <div className="text-[13px] font-semibold tabular-nums text-[#0F172A]">{dateRange}</div>
                      <div className="mt-0.5 text-[11px] text-[#64748B]">{durationLine(mission, $ui)}</div>
                    </td>

                    <td {...columnProps("Subject")} className={cell}>
                      <p className="max-w-[260px] truncate text-[13px] text-[#0F172A]" title={mission.title || undefined}>
                        {mission.title || "—"}
                      </p>
                      {requestedOn && requestedOn !== "—" && (
                        <div className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">{$ui("Requested")} {requestedOn}</div>
                      )}
                    </td>

                    <td {...columnProps("Remark")} className={cell}>
                      <p className={`max-w-[220px] truncate text-[13px] ${remark ? "text-[#0F172A]" : "text-[#64748B]"}`} title={remark || undefined}>
                        {remark || "—"}
                      </p>
                      {approverLabel && (
                        <div className="mt-0.5 max-w-[220px] truncate text-[11px] font-medium text-primary" title={approverLabel}>
                          {approverLabel}
                        </div>
                      )}
                    </td>

                    <td {...columnProps("Status")} className={`${cell} text-center`}>
                      <MissionGroupStatus members={members} />
                    </td>

                    <td className="px-2 py-1 text-right">
                      <MissionActionMenu
                        missions={members}
                        isActioning={actioningId === groupId}
                        onView={onSelectMission}
                        onDecision={(list, action) => setDecision({ id: groupId, missions: missionsForAction(list, action), action })}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        {decision && (
          <MissionDecisionDialog
            action={decision.action}
            missions={decision.missions}
            onClose={() => setDecision(null)}
            onConfirm={confirmDecision}
          />
        )}
    </div>
  );
};
