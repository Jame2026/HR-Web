import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LeaveRequest } from "../../types";
import {
  fetchLeaveDecisionTrail,
  getCachedLeaveDecisionTrail,
  type LeaveDecisionTrail,
} from "../../services/leaveRequestService";
import { buildLeaveTrailProgress } from "../../utils/leaveTrailProgress";
import { LeaveSectionCard } from "./LeaveSectionCard";
import { approvalApi } from "@/features/system-admin-audit/approval-flows/api";
import { ApprovalProgressTable } from "@/features/system-admin-audit/approval-flows/ApprovalFlowSummary";
import {
  expandApprovalDisplaySteps,
  findStepDecision,
} from "@/features/system-admin-audit/approval-flows/approvalDisplaySteps";
import type { ApprovalProgress } from "@/features/system-admin-audit/approval-flows/types";

const ACTION_LABELS: Record<string, string> = {
  approve: "Approve",
  reject: "Reject",
  cancel: "Cancel Request",
  endorse: "Endorse",
  void: "Voided",
};

interface LeaveDetailApproversInfoProps {
  request: LeaveRequest;
}

type LoadedApproval = { key: string; review?: ApprovalProgress; trail?: LeaveDecisionTrail };

async function loadApproval(
  id: string,
  status: string,
  instanceId?: string | null
): Promise<Omit<LoadedApproval, "key">> {
  if (instanceId) {
    try {
      return { review: await approvalApi.getReview(instanceId) };
    } catch {
      return { trail: await fetchLeaveDecisionTrail(id, status) };
    }
  }
  return { trail: await fetchLeaveDecisionTrail(id, status) };
}

function getUnavailableMessage(trail?: LeaveDecisionTrail): string {
  if (trail?.legacy) return "No approval chain was recorded for this request.";
  if (trail?.reason) {
    return "Approval chain is unavailable because the configured flow could not be resolved.";
  }
  return "Recorded directly without approval.";
}

function getOtherDecisions(progress: ApprovalProgress | null): ApprovalProgress["decisions"] {
  if (!progress) return [];
  const shown = new Set(
    expandApprovalDisplaySteps(progress.stages).map((row) =>
      findStepDecision(progress.decisions, row.stageNumber, row.reviewers)
    )
  );
  return progress.decisions.filter((decision) => !shown.has(decision));
}

export const LeaveDetailApproversInfo = memo(function LeaveDetailApproversInfo({
  request: r,
}: LeaveDetailApproversInfoProps) {
  const $ui = useAppUiText();
  const key = `${r.id}:${r.status}:${r.approval_instance_id ?? ""}`;
  const [loaded, setLoaded] = useState<LoadedApproval>();
  const [failedKey, setFailedKey] = useState("");

  useEffect(() => {
    let active = true;
    loadApproval(r.id, r.status, r.approval_instance_id)
      .then((data) => {
        if (active) setLoaded({ key, ...data });
      })
      .catch(() => {
        if (active) setFailedKey(key);
      });
    return () => {
      active = false;
    };
  }, [key, r.id, r.status, r.approval_instance_id]);

  const current = loaded?.key === key ? loaded : undefined;
  const trail =
    current?.trail ?? (r.approval_instance_id ? undefined : getCachedLeaveDecisionTrail(r.id, r.status));
  const review = current?.review;
  const progress = useMemo(() => {
    if (review) return review;
    return trail?.available && trail.steps.length > 0 ? buildLeaveTrailProgress(trail, r.status) : null;
  }, [review, trail, r.status]);
  const otherDecisions = useMemo(() => getOtherDecisions(progress), [progress]);

  let content: ReactNode;
  if (progress) {
    content = <ApprovalProgressTable review={progress} showRemark />;
  } else if (!trail && failedKey !== key) {
    content = <div className="py-5 text-center text-xs text-slate-400">{$ui("Loading...")}</div>;
  } else {
    content = (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
        {$ui(trail ? getUnavailableMessage(trail) : "Unable to load approval flow.")}
      </div>
    );
  }

  return (
    <LeaveSectionCard title={$ui("Approvers Info")}>
      <div className="mt-4">{content}</div>
      {otherDecisions.length > 0 && (
        <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {$ui("Decision History")}
          </h3>
          <ol className="space-y-2 text-sm">
            {otherDecisions.map((decision) => (
              <li
                key={`${decision.at}:${decision.step}:${decision.reviewer}`}
                className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {decision.reviewer} · {$ui(ACTION_LABELS[decision.action] || decision.action)}
                  </span>
                  <time dateTime={decision.at} className="text-xs text-slate-500 dark:text-slate-400">
                    {new Date(decision.at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" })}
                  </time>
                </div>
                {decision.remark && (
                  <p className="mt-1 whitespace-pre-wrap break-words text-xs text-slate-500 dark:text-slate-400">
                    {decision.remark}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </LeaveSectionCard>
  );
});
