import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth";
import type { MissionRecord } from "../types";
import { fetchMissionById } from "../services/missionService";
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

  useEffect(() => {
    let isMounted = true;
    if (!id) return;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const data = await fetchMissionById(id!);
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
  }, [id]);

  const handleBack = () => {
    if (propOnBack) {
      propOnBack();
    } else {
      navigate("/missions");
    }
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 max-w-[1400px] mx-auto min-h-screen animate-pulse space-y-6">
        <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-48" />
        <div className="h-44 bg-muted rounded-lg" />
        <div className="h-64 bg-muted rounded-lg" />
      </div>
    );
  }

  if (error || !mission) {
    return (
      <div className="p-4 sm:p-6 max-w-[1400px] mx-auto min-h-screen text-center py-20 space-y-4">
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

  return (
    <div className="p-4 sm:p-6 max-w-[1400px] mx-auto min-h-screen space-y-6 relative pb-16">
      {/* 1. View Header */}
      <ViewMissionHeader onBack={handleBack} />

      {/* 2. Employee Info */}
      <ViewMissionEmployeeInfo
        employee={employee}
        supervisorName={supervisorName}
      />

      {/* 3. Mission Info */}
      <ViewMissionBasicInfo mission={mission} />

      {/* 4. Tabs: Other Employee on Mission / Approvers Information */}
      <ViewMissionTabs
        teamEmployees={mission.team_employees}
        approvers={mission.approvers}
        approvalInstanceId={mission.approval_instance_id}
        managedByGlobalApproval={mission.managed_by_global_approval}
        approvalRefreshKey={`${mission.status}:${mission.updated_at ?? ""}`}
      />

      {/* 5. Attachment Info */}
      <ViewMissionAttachmentInfo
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
        missionId={mission.id}
        initialComments={mission.comments}
        currentUserAvatar={user?.user_metadata?.avatar_url}
      />

    </div>
  );
}

