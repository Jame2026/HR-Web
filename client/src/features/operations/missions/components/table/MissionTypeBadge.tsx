import React from "react";
import type { MissionRecord } from "../../types";

interface MissionTypeBadgeProps {
  mission: MissionRecord;
}

export const MissionTypeBadge: React.FC<MissionTypeBadgeProps> = ({ mission }) => {
  const isDaily =
    mission.mission_for === "daily" ||
    (!mission.mission_for && (!mission.from_date || !mission.from_date.includes("T")));
  const isHourly = mission.mission_for === "hourly";
  const isHalfDay = mission.mission_for === "half_day";

  return (
    <div className="flex flex-col gap-1 items-start">
      <span className="font-semibold text-slate-800 dark:text-slate-100">
        {mission.mission_type || mission.title || "Official Mission"}
      </span>
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-500 text-white shadow-2xs">
          {isHourly ? "Hourly" : isHalfDay ? "Half Day" : "Daily"}
        </span>
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          {isHourly ? "Hours" : isHalfDay ? "Half Day" : "Full Day"}
        </span>
      </div>
    </div>
  );
};

