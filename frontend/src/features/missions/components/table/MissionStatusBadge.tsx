import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MissionRecord } from "../../types";

interface MissionStatusBadgeProps {
  status?: MissionRecord["status"] | string;
  /** True when a Global Approval runs the mission: its "todo" status then means approved. */
  managedByGlobalApproval?: boolean;
}

export const MissionStatusBadge: React.FC<MissionStatusBadgeProps> = ({ status, managedByGlobalApproval = false }) => {
  const $ui = useAppUiText();
  const normStatus = (status || "").toLowerCase();

  if (normStatus === "completed" || normStatus === "approved" || normStatus === "done" || (managedByGlobalApproval && normStatus === "todo")) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#26b5b5] text-white shadow-2xs">{$ui("Approved")}</span>
    );
  }

  if (normStatus === "rejected" || normStatus === "cancelled" || normStatus === "voided") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-500 text-white shadow-2xs">
        {normStatus === "voided" ? $ui("Voided") : $ui("Rejected")}
      </span>
    );
  }

  if (normStatus === "pending_approval") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500 text-white shadow-2xs">{$ui("Pending Approval")}</span>
    );
  }

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500 text-white shadow-2xs">{$ui("Pending")}</span>
  );
};

