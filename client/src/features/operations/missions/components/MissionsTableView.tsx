import React, { useState } from "react";
import type { MissionRecord } from "../types";
import { formatKhmerFullName } from "@/features/employees-hr/employees/nameUtils";
import { formatDMY, formatRequestedOn, getCalendarDays } from "../utils/missionDateUtils";
import { MissionTypeBadge } from "./table/MissionTypeBadge";
import { MissionStatusBadge } from "./table/MissionStatusBadge";
import { MissionActionMenu } from "./table/MissionActionMenu";

export interface MissionsTableViewProps {
  missions: MissionRecord[];
  onSelectMission: (m: MissionRecord) => void;
  onVoidMission?: (m: MissionRecord) => void;
  onDeleteMission?: (m: MissionRecord) => void;
}

export const MissionsTableView: React.FC<MissionsTableViewProps> = ({
  missions,
  onSelectMission,
  onVoidMission,
  onDeleteMission,
}) => {
  const [activeActionId, setActiveActionId] = useState<string | null>(null);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xs border border-slate-100 dark:border-slate-800 overflow-hidden">
      <div className="overflow-x-auto min-h-[300px]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold bg-slate-50/50 dark:bg-slate-800/40 select-none">
              <th className="py-3 px-4 w-12 text-center">No.</th>
              <th className="py-3 px-4">
                <div className="inline-flex items-center gap-1 cursor-pointer">
                  <span>Mission Type</span>
                  <i className="ri-arrow-up-down-line text-slate-400 text-[10px]" />
                </div>
              </th>
              <th className="py-3 px-4">
                <div className="inline-flex items-center gap-1 cursor-pointer">
                  <span>Employee</span>
                  <i className="ri-arrow-up-down-line text-slate-400 text-[10px]" />
                </div>
              </th>
              <th className="py-3 px-4">
                <div className="inline-flex items-center gap-1 cursor-pointer">
                  <span>Mission Date</span>
                  <i className="ri-arrow-up-down-line text-slate-400 text-[10px]" />
                </div>
              </th>
              <th className="py-3 px-4">
                <div className="inline-flex items-center gap-1 cursor-pointer">
                  <span>Mission Subject</span>
                  <i className="ri-arrow-up-down-line text-slate-400 text-[10px]" />
                </div>
              </th>
              <th className="py-3 px-4">
                <div className="inline-flex items-center gap-1 cursor-pointer">
                  <span>Status</span>
                  <i className="ri-arrow-up-down-line text-slate-400 text-[10px]" />
                </div>
              </th>
              <th className="py-3 px-4 text-right pr-6 w-24 sticky right-0 bg-slate-50/95 dark:bg-slate-800/95 shadow-[-6px_0_8px_-4px_rgba(0,0,0,0.06)] z-10 select-none">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {missions.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-16 text-center text-slate-400 font-medium">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <i className="ri-inbox-line text-3xl text-slate-300 dark:text-slate-600" />
                    <span>No records found</span>
                  </div>
                </td>
              </tr>
            ) : (
              missions.map((mission, index) => {
                const emp = mission.employees as any;
                const empName = emp ? formatKhmerFullName(emp) : "—";
                const empCode = emp?.employee_code || emp?.biometric_user_id || "—";
                const calDays = getCalendarDays(mission.from_date || mission.due_date, mission.to_date || mission.due_date);
                const isHourly = mission.mission_for === "hourly";
                const isHalfDay = mission.mission_for === "half_day";

                const dateRangeStr =
                  mission.from_date && mission.to_date && mission.from_date !== mission.to_date
                    ? `${formatDMY(mission.from_date)} - ${formatDMY(mission.to_date)}`
                    : formatDMY(mission.from_date || mission.to_date || mission.due_date);

                const requestedOnStr = formatRequestedOn(mission.created_at);
                const requestedByName = empName;

                return (
                  <tr
                    key={mission.id}
                    onClick={() => onSelectMission(mission)}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                  >
                    {/* 1. No */}
                    <td className="py-3 px-4 text-center text-slate-400 font-semibold">
                      {index + 1}
                    </td>

                    {/* 2. Mission Type */}
                    <td className="py-3 px-4">
                      <MissionTypeBadge mission={mission} />
                    </td>

                    {/* 3. Employee */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {emp?.avatar_url ? (
                          <img
                            src={emp.avatar_url}
                            alt={empName}
                            className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center font-bold text-xs shrink-0 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
                            {empName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {empName}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {empCode}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* 4. Mission Date */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-1 items-start">
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          {dateRangeStr}
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#3b82f6] text-white shadow-2xs">
                            {calDays} {calDays === 1 ? "Days" : "Days"}
                          </span>
                          {isHourly && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                              Hourly Window
                            </span>
                          )}
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-600 text-white">
                            {isHalfDay ? "0.5 Day" : `${calDays} Day`}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* 5. Mission Subject */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-0.5 max-w-sm">
                        <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {mission.description || mission.title || "—"}
                        </span>
                        <div className="flex items-center gap-3 text-[11px] text-slate-400 flex-wrap">
                          {requestedOnStr && (
                            <span>
                              Requested on:{" "}
                              <span className="text-slate-600 dark:text-slate-300 font-medium">
                                {requestedOnStr}
                              </span>
                            </span>
                          )}
                          {requestedByName && (
                            <span>
                              Requested by:{" "}
                              <span className="text-slate-600 dark:text-slate-300 font-medium">
                                {requestedByName}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* 6. Status */}
                    <td className="py-3 px-4">
                      <MissionStatusBadge status={mission.status} />
                    </td>

                    {/* 7. Action Menu */}
                    <td className="py-3 px-4 text-right pr-6 sticky right-0 bg-white dark:bg-slate-900 group-hover:bg-slate-50/90 dark:group-hover:bg-slate-800/90 shadow-[-6px_0_8px_-4px_rgba(0,0,0,0.06)] z-10">
                      <MissionActionMenu
                        mission={mission}
                        isOpen={activeActionId === mission.id}
                        onToggle={() =>
                          setActiveActionId((prev) => (prev === mission.id ? null : mission.id))
                        }
                        onClose={() => setActiveActionId(null)}
                        onSelectMission={onSelectMission}
                        onVoidMission={onVoidMission}
                        onDeleteMission={onDeleteMission}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
