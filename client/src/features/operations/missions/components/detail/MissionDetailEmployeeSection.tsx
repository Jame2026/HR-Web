import React from "react";
import type { MissionRecord } from "../../types";

interface MissionDetailEmployeeSectionProps {
  mission: MissionRecord;
  empName: string;
}

export const MissionDetailEmployeeSection: React.FC<MissionDetailEmployeeSectionProps> = ({
  mission,
  empName,
}) => {
  const emp = mission.employees as any;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-800">
      <div>
        <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">
          Assigned Employee
        </span>
        <div className="flex items-center gap-2">
          {emp?.avatar_url ? (
            <img src={emp.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#253C7D]/10 text-[#253C7D] flex items-center justify-center font-bold text-xs">
              {empName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <div className="font-semibold text-slate-800 dark:text-slate-100">{empName}</div>
            <div className="text-[10px] text-slate-400">
              {emp?.department || "No Department"}
            </div>
          </div>
        </div>
      </div>

      <div>
        <span className="text-[10px] uppercase font-semibold text-slate-400 block mb-1">
          Mission Type &amp; Status
        </span>
        <div className="font-semibold text-slate-800 dark:text-slate-200">
          {mission.mission_type || "Official Mission"}
        </div>
        <div className="text-[11px] text-slate-500 capitalize mt-0.5">
          Status: {mission.status}
        </div>
      </div>
    </div>
  );
};

