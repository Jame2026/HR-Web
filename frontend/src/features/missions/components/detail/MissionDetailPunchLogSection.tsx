import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MissionRecord } from "../../types";
import { formatDateTime } from "../../utils/missionDateUtils";

interface MissionDetailPunchLogSectionProps {
  mission: MissionRecord;
}

export const MissionDetailPunchLogSection: React.FC<MissionDetailPunchLogSectionProps> = ({ mission }) => {
  const $ui = useAppUiText();
  if (!mission.work_checked_in_at && !mission.work_checked_out_at) return null;

  return (
    <div className="space-y-1">
      <span className="text-[10px] uppercase font-semibold text-muted-foreground">{$ui("Field Punch Attendance")}</span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3 rounded border border-border bg-white">
          <div className="text-[11px] font-semibold text-emerald-600 mb-1 flex items-center gap-1">
            <i className="ri-checkbox-circle-fill" />{$ui("Check In")}</div>
          <div className="text-foreground">
            {$ui(formatDateTime(mission.work_checked_in_at))}
          </div>
          {mission.work_image_url && (
            <img
              src={mission.work_image_url}
              alt={$ui("Check-in verification")}
              className="mt-2 w-full max-h-32 object-cover rounded border border-border"
            />
          )}
        </div>

        <div className="p-3 rounded border border-border bg-white">
          <div className="text-[11px] font-semibold text-blue-600 mb-1 flex items-center gap-1">
            <i className="ri-checkbox-circle-fill" />{$ui("Check Out")}</div>
          <div className="text-foreground">
            {$ui(formatDateTime(mission.work_checked_out_at))}
          </div>
          {mission.work_check_out_image_url && (
            <img
              src={mission.work_check_out_image_url}
              alt={$ui("Check-out verification")}
              className="mt-2 w-full max-h-32 object-cover rounded border border-border"
            />
          )}
        </div>
      </div>
    </div>
  );
};

