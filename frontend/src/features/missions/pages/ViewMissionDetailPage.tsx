import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth";
import type { MissionRecord, MissionRosterMember } from "../types";
import { fetchAllMissions, fetchMissionById } from "../services/missionService";
import { runMissionDecision } from "../services/missionDecisions";
import { findMissionGroup } from "../utils/missionGroups";
import { MissionStatus } from "../constants";
import { ViewMissionEmployeesTable } from "../components/view-detail/ViewMissionEmployeesTable";
import { MissionDecisionDialog, type MissionDecision } from "../components/table/MissionDecisionDialog";
import { missionsForAction } from "../utils/missionActions";
import { Button } from "@/shared/components/ui/button";
import { ViewMissionHeader } from "../components/view-detail/ViewMissionHeader";
import { ViewMissionEmployeeInfo } from "../components/view-detail/ViewMissionEmployeeInfo";
import { ViewMissionBasicInfo } from "../components/view-detail/ViewMissionBasicInfo";
import { ViewMissionTabs } from "../components/view-detail/ViewMissionTabs";
import { ViewMissionAttachmentInfo } from "../components/view-detail/ViewMissionAttachmentInfo";
import { ViewMissionComments } from "../components/view-detail/ViewMissionComments";

export interface ViewMissionDetailPageProps {
  missionId?: string;
  initialMission?: MissionRecord | null;
  onBack?: () => void;
}

export default function ViewMissionDetailPage({
  missionId: propId,
  initialMission,
  onBack: propOnBack,
}: ViewMissionDetailPageProps) {
  const $ui = useAppUiText();
  const params = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const id = propId || params.id;
  const [mission, setMission] = useState<MissionRecord | null>(initialMission || null);
  const [loading, setLoading] = useState<boolean>(!initialMission);
  const [error, setError] = useState<string | null>(null);
  /** Individual mission records visible to the signed-in user. */
  const [members, setMembers] = useState<MissionRecord[]>([]);
  const [headerDecision, setHeaderDecision] = useState<"approve" | "reject" | null>(null);

  /** The employees of the mission come from the list, where records saved together are grouped. */
  const loadMembers = useCallback(async (missionId: string) => {
    const all = await fetchAllMissions().catch(() => [] as MissionRecord[]);
    const group = findMissionGroup(all, missionId);
    setMembers(group?.members ?? []);
    return group?.members ?? [];
  }, []);

  useEffect(() => {
    let isMounted = true;
    if (!id) return;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const [data] = await Promise.all([fetchMissionById(id!), loadMembers(id!)]);
        if (!isMounted) return;
        if (!data) {
          setError(appUiText("Mission not found."));
        } else {
          setMission(data);
        }
      } catch (err: any) {
        if (!isMounted) return;
        setError(err?.message || appUiText("Failed to load mission details."));
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    load();
    return () => {
      isMounted = false;
    };
  }, [id, loadMembers]);

  /**
   * Acts on one employee's record from the employees table, then reloads. When the record this page was opened
   * with is deleted, the page moves to another employee of the mission, or back to the list if none is left.
   */
  const handleDecision = useCallback(async (targets: MissionRecord[], action: MissionDecision, remark: string) => {
    if (!id) return;
    try {
      await runMissionDecision(targets, action, remark);
    } finally {
      const remaining = await loadMembers(id);
      const stillHere = remaining.some((member) => member.id === id);
      if (stillHere) {
        const fresh = await fetchMissionById(id).catch(() => null);
        if (fresh) setMission(fresh);
      } else if (remaining.length > 0) {
        navigate(`/missions/view/${remaining[0].id}`, { replace: true });
      } else if (action === "delete") {
        navigate("/missions");
      }
    }
  }, [id, loadMembers, navigate]);

  const handleBack = () => {
    if (propOnBack) {
      propOnBack();
    } else {
      navigate("/missions");
    }
  };

  if (loading) {
    return (
      <div className="p-3 sm:p-4 lg:p-5 min-h-screen animate-pulse space-y-6">
        <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-48" />
        <div className="h-44 bg-muted rounded-lg" />
        <div className="h-64 bg-muted rounded-lg" />
      </div>
    );
  }

  if (error || !mission) {
    return (
      <div className="p-3 sm:p-4 lg:p-5 min-h-screen text-center py-20 space-y-4">
        <i className="ri-error-warning-line text-4xl text-rose-500" />
        <h2 className="text-lg font-semibold text-foreground">
          {error || $ui("Mission not found")}
        </h2>
        <div>
          <button
            type="button"
            onClick={handleBack}
            className="px-4 py-2 bg-[#0284c7] text-white rounded text-xs font-medium hover:bg-[#0369a1] transition-colors cursor-pointer"
          >{$ui("Back to Missions")}</button>
        </div>
      </div>
    );
  }

  const employee = mission.employees as any;
  const supervisorName = mission.approvers?.supervisor?.name;

  // Approve and Reject once for the whole mission, shown to whoever the waiting step is on.
  const decisionMembers = members.length > 0 ? members : [mission];
  // Approvers may receive team names without access to individual records or statuses.
  const team = new Map<string, MissionRosterMember>();
  for (const employee of mission.team_employees ?? []) {
    team.set(employee.id, { employee_id: employee.id, employees: employee });
  }
  for (const member of mission.team_roster ?? []) {
    team.set(member.employee_id, member);
  }
  const roster = [...team.values()];
  const rosterCount = new Set([...decisionMembers.map(member => member.assigned_to), ...roster.map(member => member.employee_id)]).size;
  const canDecideGroup = missionsForAction(decisionMembers, "approve").length > 0;

  // Each employee's approval, once per approval (records saved with one shared approval show it once).
  const approvalSections = members
    .filter((member, index) => member.approval_instance_id
      && members.findIndex((other) => other.approval_instance_id === member.approval_instance_id) === index)
    .map((member) => ({
      id: member.approval_instance_id as string,
      label: member.employees ? formatKhmerFullName(member.employees as never) : appUiText("Employee"),
    }));

  // One approval decides the whole mission; older team missions may still carry one per employee.
  const groupApprovalId =
    mission.approval_instance_id ?? members.find((member) => member.approval_instance_id)?.approval_instance_id ?? undefined;

  return (
    <div className="p-3 sm:p-4 lg:p-5 min-h-screen space-y-6 relative pb-16">
      {/* 1. View Header */}
      <ViewMissionHeader
        onBack={handleBack}
        actions={canDecideGroup && (
          <>
            <Button type="button" variant="outline" className="border-rose-200 text-rose-700 hover:bg-rose-50" onClick={() => setHeaderDecision("reject")}>
              <i className="ri-close-circle-line text-base" aria-hidden="true" />{$ui("Reject")}
            </Button>
            <Button type="button" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => setHeaderDecision("approve")}>
              <i className="ri-checkbox-circle-line text-base" aria-hidden="true" />{$ui("Approve")}
            </Button>
          </>
        )}
      />
      {headerDecision && (
        <MissionDecisionDialog
          action={headerDecision}
          missions={decisionMembers}
          onClose={() => setHeaderDecision(null)}
          onConfirm={(remark) => handleDecision(decisionMembers, headerDecision, remark)}
        />
      )}

      {members.length > 0 || roster.length > 0 ? (
        <>
          {/* 2. Mission Info, with the creator ("Requested by") and the status of all employees */}
          <ViewMissionBasicInfo mission={mission} members={members} />

          {/* 3. Two tabs: the employees selected for the mission, and the mission's approvers */}
          <ViewMissionTabs
            teamLabel={<>{$ui("Employees on this Mission")} ({rosterCount})</>}
            teamContent={<ViewMissionEmployeesTable members={decisionMembers} roster={roster} onDecision={handleDecision} hideHeading />}
            approvalInstanceId={groupApprovalId}
            approvalProgress={mission.approval_progress}
            approvalSections={approvalSections}
            managedByGlobalApproval={mission.managed_by_global_approval || decisionMembers.some((member) => member.managed_by_global_approval)}
            approvalRefreshKey={decisionMembers.map((member) => `${member.status}:${member.updated_at ?? ""}`).join("|")}
            recordedDirectly={decisionMembers.every((member) => member.status === MissionStatus.Record)}
          />
        </>
      ) : (
        <>
          {/* Fallback when the mission is not in the user's list: the single record as before. */}
          <ViewMissionEmployeeInfo
            employee={employee}
            supervisorName={supervisorName}
          />
          <ViewMissionBasicInfo mission={mission} />
          <ViewMissionTabs
            teamEmployees={mission.team_employees}
            approvers={mission.approvers}
            approvalInstanceId={mission.approval_instance_id}
            approvalProgress={mission.approval_progress}
            managedByGlobalApproval={mission.managed_by_global_approval}
            approvalRefreshKey={`${mission.status}:${mission.updated_at ?? ""}`}
            recordedDirectly={mission.status === MissionStatus.Record}
          />
        </>
      )}

      {/* 5. Attachment Info */}
      <ViewMissionAttachmentInfo
        canEdit={Boolean(mission.can_manage_mission && ["approved", "record"].includes(mission.status))}
        missionId={mission.id}
        employeeId={mission.assigned_to || null}
        attachmentUrl={mission.attachment_url}
        attachmentName={mission.attachment_name}
        onAttachmentUpdated={(url, name) => {
          setMission((prev) =>
            prev ? { ...prev, attachment_url: url || undefined, attachment_name: name || undefined } : null
          );
        }}
      />

      {/* 6. Comments */}
      <ViewMissionComments
        canComment={mission.can_comment === true}
        missionId={mission.id}
        initialComments={mission.comments}
        currentUserAvatar={user?.user_metadata?.avatar_url}
      />

    </div>
  );
}

