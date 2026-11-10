import React from "react";
import type { MissionRecord } from "../types";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";
import { MissionDetailHeader } from "./detail/MissionDetailHeader";
import { MissionDetailEmployeeSection } from "./detail/MissionDetailEmployeeSection";
import { MissionDetailPunchLogSection } from "./detail/MissionDetailPunchLogSection";

export interface MissionDetailModalProps {
  mission: MissionRecord | null;
  onClose: () => void;
  onCheckInOut?: (m: MissionRecord, mode: "check_in" | "check_out") => void;
}

export const MissionDetailModal: React.FC<MissionDetailModalProps> = ({
  mission,
  onClose,
  onCheckInOut,
}) => {
  if (!mission) return null;
  const emp = mission.employees as any;
  const empName = emp ? formatKhmerFullName(emp) : "Unassigned";

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in-50">
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full my-auto overflow-hidden text-xs flex flex-col max-h-[90vh]">
        {/* Header */}
        <MissionDetailHeader title={mission.title || "Mission Details"} onClose={onClose} />

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Employee & Type */}
          <MissionDetailEmployeeSection mission={mission} empName={empName} />

          {/* Schedule / Dates */}
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-semibold text-slate-400">Schedule &amp; Dates</span>
            <div className="p-3 bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <span className="text-slate-500">Effective Date:</span>{" "}
                <strong className="text-slate-800 dark:text-slate-200">{mission.from_date || "—"}</strong>
              </div>
              {mission.to_date && mission.to_date !== mission.from_date && (
                <div>
                  <span className="text-slate-500">To:</span>{" "}
                  <strong className="text-slate-800 dark:text-slate-200">{mission.to_date}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Location & GPS Info */}
          {mission.work_address && (
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Location</span>
              <div className="p-3 bg-sky-50/50 dark:bg-sky-950/20 rounded border border-sky-100 dark:border-sky-900/40 text-slate-700 dark:text-slate-300">
                <div className="flex items-start gap-2">
                  <i className="ri-map-pin-2-fill text-sky-600 dark:text-sky-400 mt-0.5" />
                  <div>
                    <div className="font-medium">{mission.work_address}</div>
                    {mission.work_lat && mission.work_lng && (
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        GPS: {Number(mission.work_lat).toFixed(6)}, {Number(mission.work_lng).toFixed(6)}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Check-In / Check-Out Log */}
          <MissionDetailPunchLogSection mission={mission} />

          {/* Description & Details */}
          {mission.description && (
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-semibold text-slate-400">Mission Details</span>
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {mission.description}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900">
          <div>
            {onCheckInOut && (
              <button
                type="button"
                onClick={() => {
                  const mode = mission.work_status === "checked_in" ? "check_out" : "check_in";
                  onCheckInOut(mission, mode);
                  onClose();
                }}
                className={`px-3 py-1.5 rounded font-medium text-xs border transition-colors cursor-pointer ${
                  mission.work_status === "checked_in"
                    ? "border-blue-400 text-blue-600 hover:bg-blue-50"
                    : "border-emerald-400 text-emerald-600 hover:bg-emerald-50"
                }`}
              >
                <i className="ri-map-pin-user-line mr-1.5" />
                {mission.work_status === "checked_in" ? "Check Out of Mission" : "Check In to Mission"}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded font-medium cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
