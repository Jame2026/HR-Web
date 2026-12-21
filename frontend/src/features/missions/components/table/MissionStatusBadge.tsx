import { RecordStatus } from "@/features/attendance-scheduling/attendance-logs/components/requestAppearance";
import React from "react";
import type { MissionRecord } from "../../types";
import { MissionDisplayStatus } from "../../constants";
import { missionDisplayStatus, missionStatusLabel } from "../../utils/missionStatus";

interface MissionStatusBadgeProps {
  status?: MissionRecord["status"];
  managedByGlobalApproval?: boolean;
}

const STATUS_STYLE: Record<MissionDisplayStatus, { dot: string; text: string }> = {
  [MissionDisplayStatus.Approved]: { dot: "bg-[#16A34A]", text: "text-[#15803D]" },
  [MissionDisplayStatus.Record]: { dot: "bg-sky-500", text: "text-sky-700 dark:text-sky-400" },
  [MissionDisplayStatus.Pending]: { dot: "bg-[#D97706]", text: "text-[#B45309]" },
  [MissionDisplayStatus.Voided]: { dot: "bg-slate-500", text: "text-slate-600 dark:text-slate-300" },
  [MissionDisplayStatus.Rejected]: { dot: "bg-[#DC2626]", text: "text-[#B91C1C]" },
  [MissionDisplayStatus.NoApproval]: { dot: "bg-[#94A3B8]", text: "text-[#64748B]" },
};

export const MissionStatusBadge: React.FC<MissionStatusBadgeProps> = ({ status, managedByGlobalApproval = false }) => {
  const style = STATUS_STYLE[missionDisplayStatus(status, managedByGlobalApproval)];
  return <RecordStatus {...style} label={missionStatusLabel(status, managedByGlobalApproval)} />;
};
