import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { HiringRequest } from "../../types";
import { evaluateStageSla } from "../../constants/slaConfig";

interface Props {
  request: HiringRequest;
}

export const HiringRequestStatusBadges = memo(function HiringRequestStatusBadges({ request: r }: Props) {
  const $ui = useAppUiText();
  const getUrgencyBadge = (urgency: string) => {
    switch (urgency) {
      case "urgent":
        return "bg-rose-100 text-rose-700 border-rose-200";
      case "high":
        return "bg-orange-100 text-orange-700 border-orange-200";
      case "medium":
        return "bg-amber-100 text-amber-700 border-amber-200";
      default:
        return "bg-muted text-foreground border-border";
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <i className="ri-checkbox-circle-fill text-xs" />{$ui("Fully Approved & Job Live")}</span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
            <i className="ri-close-line text-xs" />{$ui("Rejected")}</span>
        );
      case "fulfilled":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
            <i className="ri-team-fill text-xs" />{$ui("Position Hired")}</span>
        );
      case "pending_chairman_review":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
            <i className="ri-vip-crown-line text-xs" />{$ui("Stage 4: Awaiting Chairwoman Authorization")}</span>
        );
      case "pending_hr_admin_review":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
            <i className="ri-shield-star-line text-xs" />{$ui("Stage 3: HR Director Approval")}</span>
        );
      case "pending_hr_review":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
            <i className="ri-user-star-line text-xs" />{$ui("Stage 2: HR Manager Review")}</span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
            <i className="ri-time-line text-xs" />{$ui("Stage 1: Awaiting Branch Endorsement")}</span>
        );
    }
  };

  const slaEval = evaluateStageSla(r.status, r.stage_entered_at || r.created_at, false);

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {$ui(getStatusBadge(r.status))}
      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${getUrgencyBadge(r.urgency)}`}>
        {$ui(r.urgency.toUpperCase())}
      </span>
      {slaEval && r.status !== "approved" && r.status !== "rejected" && (
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
            slaEval.isOverdue
              ? "bg-rose-50 text-rose-700 border-rose-200 animate-pulse"
              : slaEval.urgencyLevel === "warning"
              ? "bg-amber-50 text-amber-700 border-amber-200"
              : "bg-blue-50 text-blue-700 border-blue-200"
          }`}
          title={$ui("Allowed: {{value0}}h · Elapsed: {{value1}}h", { value0: (slaEval.allowedHours), value1: (slaEval.hoursElapsed) })}
        >
          <i className={slaEval.isOverdue ? "ri-alarm-warning-line text-rose-600" : "ri-time-line"} />
          {slaEval.badgeText}
        </span>
      )}
    </div>
  );
});
