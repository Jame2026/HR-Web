import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
  const emp = mission.employees as any;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 bg-muted rounded-lg border border-border">
      <div>
        <span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-1">{$ui("Assigned Employee")}</span>
        <div className="flex items-center gap-2">
          {emp?.avatar_url ? (
            <img src={emp.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
              {$ui(empName.slice(0, 2).toUpperCase())}
            </div>
          )}
          <div>
            <div className="font-semibold text-foreground">{empName}</div>
            <div className="text-[10px] text-muted-foreground">
              {emp?.department || $ui("No Department")}
            </div>
          </div>
        </div>
      </div>

      <div>
        <span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-1">{$ui("Mission Type & Status")}</span>
        <div className="font-semibold text-foreground">
          {mission.mission_type || $ui("Official Mission")}
        </div>
        <div className="text-[11px] text-muted-foreground capitalize mt-0.5">{$ui("Status:")}{mission.status}
        </div>
      </div>
    </div>
  );
};

