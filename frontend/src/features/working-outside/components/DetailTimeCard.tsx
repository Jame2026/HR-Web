import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface DetailTimeCardProps {
  inTime: string;
  outTime: string;
  duration: string;
}

export function DetailTimeCard({ inTime, outTime, duration }: DetailTimeCardProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-lg shadow-2xs overflow-hidden">
      <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-border">
        <i className="ri-time-line text-primary dark:text-blue-400 text-xs" />
        <h3 className="text-xs font-bold text-foreground">{$ui("Time Information")}</h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border py-1.5 px-1">
        <div className="py-1 px-2 text-center">
          <p className="text-[10px] font-medium text-muted-foreground">{$ui("Check-in Time")}</p>
          <p className="text-xs sm:text-sm font-bold text-foreground mt-0.5">
            {inTime}
          </p>
        </div>

        <div className="py-1 px-2 text-center">
          <p className="text-[10px] font-medium text-muted-foreground">{$ui("Check-out Time")}</p>
          <p className="text-xs sm:text-sm font-bold text-foreground mt-0.5">
            {outTime}
          </p>
        </div>

        <div className="py-1 px-2 text-center">
          <p className="text-[10px] font-medium text-muted-foreground">{$ui("Total Duration")}</p>
          <p className="text-xs sm:text-sm font-bold text-foreground mt-0.5">
            {duration}
          </p>
        </div>
      </div>
    </div>
  );
}

