import React from "react";
import type { MissionRecord } from "../../types";
import { formatDateTime } from "../../utils/missionDateUtils";

interface MissionDetailPunchLogSectionProps {
  mission: MissionRecord;
}

export const MissionDetailPunchLogSection: React.FC<MissionDetailPunchLogSectionProps> = ({ mission }) => {
  if (!mission.work_checked_in_at && !mission.work_checked_out_at) return null;

  return (
    <div className="space-y-1">
      <span className="text-[10px] uppercase font-semibold text-slate-400">Field Punch Attendance</span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
          <div className="text-[11px] font-semibold text-emerald-600 mb-1 flex items-center gap-1">
            <i className="ri-checkbox-circle-fill" /> Check In
          </div>
          <div className="text-slate-700 dark:text-slate-300">
            {formatDateTime(mission.work_checked_in_at)}
          </div>
          {mission.work_image_url && (
            <img
              src={mission.work_image_url}
              alt="Check-in verification"
              className="mt-2 w-full max-h-32 object-cover rounded border border-slate-200"
            />
          )}
        </div>

        <div className="p-3 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
          <div className="text-[11px] font-semibold text-blue-600 mb-1 flex items-center gap-1">
            <i className="ri-checkbox-circle-fill" /> Check Out
          </div>
          <div className="text-slate-700 dark:text-slate-300">
            {formatDateTime(mission.work_checked_out_at)}
          </div>
          {mission.work_check_out_image_url && (
            <img
              src={mission.work_check_out_image_url}
              alt="Check-out verification"
              className="mt-2 w-full max-h-32 object-cover rounded border border-slate-200"
            />
          )}
        </div>
      </div>
    </div>
  );
};

