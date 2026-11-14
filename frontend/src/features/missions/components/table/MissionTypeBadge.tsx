import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MissionRecord } from "../../types";

interface MissionTypeBadgeProps {
  mission: MissionRecord;
}

export const MissionTypeBadge: React.FC<MissionTypeBadgeProps> = ({ mission }) => {
  const $ui = useAppUiText();
  const isDaily =
    mission.mission_for === "daily" ||
    (!mission.mission_for && (!mission.from_date || !mission.from_date.includes("T")));
  const isHourly = mission.mission_for === "hourly";
  const isHalfDay = mission.mission_for === "half_day";

  return (
    <div className="flex flex-col gap-1 items-start">
      <span className="font-semibold text-foreground">
        {mission.mission_type || mission.title || $ui("Official Mission")}
      </span>
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-500 text-white shadow-2xs">
          {isHourly ? $ui("Hourly") : isHalfDay ? $ui("Half Day") : $ui("Daily")}
        </span>
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-foreground border border-border">
          {isHourly ? $ui("Hours") : isHalfDay ? $ui("Half Day") : $ui("Full Day")}
        </span>
      </div>
    </div>
  );
};

