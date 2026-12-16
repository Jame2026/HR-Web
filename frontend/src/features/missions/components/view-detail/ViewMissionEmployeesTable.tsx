import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import { formatEmployeePosition, formatKhmerFullName } from "@/shared/lib/employeeName";
import { EmployeeAvatar } from "@/features/leave-holidays/leave/components/requests/EmployeeAvatar";
import { ApprovalReviewLink } from "@/features/system-admin-audit/approval-flows/ApprovalReviewLink";
import type { MissionRecord } from "../../types";
import { missionsForAction } from "../../utils/missionActions";
import { MissionStatus } from "../../constants";
import { MissionStatusBadge } from "../table/MissionStatusBadge";
import { MissionActionMenu } from "../table/MissionActionMenu";
import { MissionDecisionDialog, type MissionDecision } from "../table/MissionDecisionDialog";

interface ViewMissionEmployeesTableProps {
  /** Every employee's record of this mission. */
  members: MissionRecord[];
  /** Approve, reject, void or delete with the reason from the dialog; throws to keep the dialog open. */
  onDecision: (missions: MissionRecord[], action: MissionDecision, remark: string) => Promise<void>;
  /** Hide the section heading when a tab already names the table. */
  hideHeading?: boolean;
}

const headerCell = "whitespace-nowrap px-3.5 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-[#64748B]";
const cell = "px-3.5 py-3 align-middle";

/**
 * The employees selected for the mission. Each has their own record and approval, so each row shows that
 * employee's status and approvers and has its own actions.
 */
export function ViewMissionEmployeesTable({ members, onDecision, hideHeading = false }: Readonly<ViewMissionEmployeesTableProps>) {
  const $ui = useAppUiText();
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
    <div className="space-y-3">
      {!hideHeading && (
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#0284c7]">
          {$ui("EMPLOYEES ON THIS MISSION")} <span className="font-semibold text-[#64748B]">({members.length})</span>
        </h2>
      )}
      <div className="overflow-x-auto rounded-sm border border-border bg-white shadow-2xs">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E2E8F0]">
              <th className={`${headerCell} w-12`}>{$ui("No.")}</th>
              <th className={headerCell}>{$ui("Employee")}</th>
              <th className={headerCell}>{$ui("Position")}</th>
              <th className={headerCell}>{$ui("Division")}</th>
              <th className={headerCell}>{$ui("Department")}</th>
              <th className={headerCell}>{$ui("Approvers")}</th>
              <th className={`${headerCell} text-center`}>{$ui("Status")}</th>
              <th className="w-14 px-2 py-2.5"><span className="sr-only">{$ui("Actions")}</span></th>
            </tr>
          </thead>
          <tbody>
            {members.map((member, index) => {
              const employee = member.employees as Record<string, any> | undefined;
              const name = employee ? formatKhmerFullName(employee as never) : "—";
              const code = employee?.employee_code || employee?.biometric_user_id || "";
              const position = formatEmployeePosition(employee?.position || employee?.role, employee?.employee_level) || "—";
              const approvers = member.approval_approver_names?.join(", ") || "";
              const recordedDirectly = member.status === MissionStatus.Record;
              return (
                <tr key={member.id} className="border-b border-[#EEF2F6] last:border-0 hover:bg-[#F8FAFC]">
                  <td className={`${cell} text-xs tabular-nums text-[#64748B]`}>{index + 1}</td>
                  <td className={cell}>
                    <div className="flex items-center gap-2.5">
                      <EmployeeAvatar employee={employee as never} size={32} />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-[#0F172A]">{name}</div>
                        {code && <div className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">{$ui("ID")} {code}</div>}
                      </div>
                    </div>
                  </td>
                  <td className={`${cell} text-xs text-[#334155]`}>{position}</td>
                  <td className={`${cell} text-xs text-[#334155]`}>{employee?.division || "—"}</td>
                  <td className={`${cell} text-xs text-[#334155]`}>{employee?.department || "—"}</td>
                  <td className={cell}>
                    {recordedDirectly
                      ? <div className="text-xs text-muted-foreground">{$ui("Recorded directly without approval.")}</div>
                      : <div className="max-w-[220px] truncate text-xs font-medium text-primary" title={approvers || undefined}>{approvers || "—"}</div>}
                    {member.approval_instance_id && (
                      <div className="mt-1.5"><ApprovalReviewLink id={member.approval_instance_id} /></div>
                    )}
                  </td>
                  <td className={`${cell} text-center`}>
                    <MissionStatusBadge status={member.status} managedByGlobalApproval={member.managed_by_global_approval} />
                  </td>
                  <td className="px-2 py-1 text-right">
                    <MissionActionMenu
                      missions={[member]}
                      hideApproval
                      isActioning={actioningId === member.id}
                      onDecision={(list, action) => setDecision({ id: member.id, missions: missionsForAction(list, action), action })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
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
}
