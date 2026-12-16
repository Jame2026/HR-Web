import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MissionRecord } from "../../types";
import { MissionDisplayStatus } from "../../constants";
import { missionDisplayStatus, missionStatusLabel } from "../../utils/missionStatus";

interface MissionStatusBadgeProps {
  status?: MissionRecord["status"];
  /** True when a Global Approval runs the mission. Older approved missions were stored as "todo". */
  managedByGlobalApproval?: boolean;
}

/** Same colours as the Leave requests table; labels come from the shared mission status labels. */
const STATUS_STYLE: Record<MissionDisplayStatus, { dot: string; text: string }> = {
  [MissionDisplayStatus.Approved]: { dot: "bg-[#16A34A]", text: "text-[#15803D]" },
  [MissionDisplayStatus.Record]: { dot: "bg-sky-500", text: "text-sky-700 dark:text-sky-400" },
  [MissionDisplayStatus.Pending]: { dot: "bg-[#D97706]", text: "text-[#B45309]" },
  [MissionDisplayStatus.Rejected]: { dot: "bg-[#DC2626]", text: "text-[#B91C1C]" },
  [MissionDisplayStatus.NoApproval]: { dot: "bg-[#94A3B8]", text: "text-[#64748B]" },
};

export const MissionStatusBadge: React.FC<MissionStatusBadgeProps> = ({ status, managedByGlobalApproval = false }) => {
  const $ui = useAppUiText();
  const style = STATUS_STYLE[missionDisplayStatus(status, managedByGlobalApproval)];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${style.dot}`} />
      <span className={`text-xs font-medium ${style.text}`}>{$ui(missionStatusLabel(status, managedByGlobalApproval))}</span>
    </span>
  );
};
