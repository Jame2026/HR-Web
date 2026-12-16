import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { MissionRecord } from "../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { EmployeeAvatar } from "@/features/leave-holidays/leave/components/requests/EmployeeAvatar";
import { formatDMY, formatRequestedOn, getCalendarDays } from "../utils/missionDateUtils";
import { MissionStatusBadge } from "./table/MissionStatusBadge";
import { MissionActionMenu } from "./table/MissionActionMenu";
import { MissionDecisionDialog, type MissionDecision } from "./table/MissionDecisionDialog";

export interface MissionsTableViewProps {
  missions: MissionRecord[];
  onSelectMission: (m: MissionRecord) => void;
  /** Approve, reject, void or delete with the reason typed in the dialog; throws to keep the dialog open. */
  onDecision: (m: MissionRecord, action: MissionDecision, remark: string) => Promise<void>;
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
  const dayText = mission.mission_for === "half_day"
    ? $ui("0.5 day")
    : days === 1 ? $ui("1 day") : $ui("{{value0}} days", { value0: days });
  const time = isPartDay && mission.from_time && mission.to_time
    ? ` · ${mission.from_time.slice(0, 5)} – ${mission.to_time.slice(0, 5)}`
    : "";
  return `${dayText}${time}`;
}

export const MissionsTableView: React.FC<MissionsTableViewProps> = ({
  missions,
  onSelectMission,
  onDecision,
  rowOffset = 0,
}) => {
  const $ui = useAppUiText();
  const [decision, setDecision] = useState<{ mission: MissionRecord; action: MissionDecision } | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const confirmDecision = async (remark: string) => {
    if (!decision) return;
    setActioningId(decision.mission.id);
    try {
      await onDecision(decision.mission, decision.action, remark);
    } finally {
      setActioningId(null);
    }
  };

  return (
    <div className="min-h-[220px] overflow-x-auto">
        <table className="w-full min-w-[1040px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-white">
              <th className={`${headerCell} w-14`}>{$ui("No.")}</th>
              <th className={`${headerCell} min-w-[200px]`}>{$ui("Employee")}</th>
              <th className={`${headerCell} min-w-[170px]`}>{$ui("Mission Type")}</th>
              <th className={`${headerCell} min-w-[160px]`}>{$ui("Date")}</th>
              <th className={`${headerCell} min-w-[200px]`}>{$ui("Subject")}</th>
              <th className={`${headerCell} min-w-[160px]`}>{$ui("Remark")}</th>
              <th className={`${headerCell} w-36 text-center`}>{$ui("Status")}</th>
              <th className="w-16 px-2 py-3">
                <span className="sr-only">{$ui("Actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {missions.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-16 text-center text-xs font-medium text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <i className="ri-inbox-line text-3xl text-slate-300" aria-hidden="true" />
                    <span>{$ui("No records found")}</span>
                  </div>
                </td>
              </tr>
            ) : (
              missions.map((mission, index) => {
                const emp = mission.employees;
                const empName = emp ? formatKhmerFullName(emp as never) : "—";
                const empCode = emp?.employee_code || "";
                const dateRange =
                  mission.from_date && mission.to_date && mission.from_date !== mission.to_date
                    ? `${formatDMY(mission.from_date)} – ${formatDMY(mission.to_date)}`
                    : formatDMY(mission.from_date || mission.to_date || mission.due_date);
                const requestedOn = formatRequestedOn(mission.created_at);
                const remark = mission.remark?.trim() || "";
                const approverNames = mission.approval_approver_names?.join(", ");

                return (
                  <tr
                    key={mission.id}
                    className="border-b border-[#EEF2F6] transition-colors last:border-0 hover:bg-[#F8FAFC]"
                  >
                    <td className={`${cell} text-xs tabular-nums text-[#64748B]`}>{rowOffset + index + 1}</td>

                    <td className={cell}>
                      <div className="flex items-center gap-2.5">
                        <EmployeeAvatar employee={emp} size={34} />
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-semibold text-[#0F172A]">{empName}</div>
                          {empCode && <div className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">{$ui("ID")} {empCode}</div>}
                        </div>
                      </div>
                    </td>

                    <td className={cell}>
                      <div className="flex items-center gap-2">
                        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-[2px] bg-[#0284C7]" />
                        <span className="text-[13px] font-medium text-[#0F172A]">{mission.mission_type || $ui("Official Mission")}</span>
                      </div>
                      <p className="mt-0.5 pl-4 text-[11px] text-[#64748B]">{$ui(MISSION_FOR_LABELS[mission.mission_for || "daily"] || "Full Day")}</p>
                    </td>

                    <td className={`${cell} whitespace-nowrap`}>
                      <div className="text-[13px] font-semibold tabular-nums text-[#0F172A]">{dateRange}</div>
                      <div className="mt-0.5 text-[11px] text-[#64748B]">{durationLine(mission, $ui)}</div>
                    </td>

                    <td className={cell}>
                      <p className="max-w-[260px] truncate text-[13px] text-[#0F172A]" title={mission.title || undefined}>
                        {mission.title || "—"}
                      </p>
                      {requestedOn && requestedOn !== "—" && (
                        <div className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">{$ui("Requested")} {requestedOn}</div>
                      )}
                    </td>

                    <td className={cell}>
                      <p className={`max-w-[220px] truncate text-[13px] ${remark ? "text-[#0F172A]" : "text-[#64748B]"}`} title={remark || undefined}>
                        {remark || "—"}
                      </p>
                      {approverNames && (
                        <div className="mt-0.5 max-w-[220px] truncate text-[11px] font-medium text-primary" title={approverNames}>
                          {approverNames}
                        </div>
                      )}
                    </td>

                    <td className={`${cell} text-center`}>
                      <MissionStatusBadge status={mission.status} managedByGlobalApproval={mission.managed_by_global_approval} />
                    </td>

                    <td className="px-2 py-1 text-right">
                      <MissionActionMenu
                        mission={mission}
                        isActioning={actioningId === mission.id}
                        onView={onSelectMission}
                        onDecision={(m, action) => setDecision({ mission: m, action })}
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
            mission={decision.mission}
            onClose={() => setDecision(null)}
            onConfirm={confirmDecision}
          />
        )}
    </div>
  );
};
