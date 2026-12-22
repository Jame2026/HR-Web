import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useStorageImages } from "@/hooks/useStorageImage";
import { memo, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LeaveRequest } from "../../types";
import {
  fetchLeaveDecisionTrail,
  getCachedLeaveDecisionTrail,
  type LeaveDecisionTrail,
  type LeaveDecisionTrailParticipant,
  type LeaveDecisionTrailStep,
} from "../../services/leaveRequestService";
import { LeaveSectionCard } from "./LeaveSectionCard";
import { approvalApi, type ApprovalReview } from "@/features/system-admin-audit/approval-flows/api";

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

type Badge = { label: string; className: string };

function participantBadge(
  participant: LeaveDecisionTrailParticipant,
  step: LeaveDecisionTrailStep,
  status: string
): Badge {
  const rejected = step.decisions.some(
    (decision) => decision.action === "reject" && decision.employeeId === participant.id
  );
  if (rejected) {
    return { label: "Rejected", className: "bg-rose-500" };
  }
  const decided = step.decisions.find((decision) => decision.employeeId === participant.id);
  if (decided) {
    return decided.action === "endorse"
      ? { label: "Endorsed", className: "bg-[#5b9bd5]" }
      : { label: "Approved", className: "bg-[#36c9c6]" };
  }
  if (status === "cancelled") {
    return { label: "Cancelled", className: "bg-slate-500" };
  }
  return { label: "Pending", className: "bg-[#5b9bd5]" };
}

// Participants of one approval step are alternatives: any one of them may act.
const WITHIN_STEP_SEPARATOR = "OR";

export const LeaveDetailApproversInfo = memo(function LeaveDetailApproversInfo({
  request: r,
}: LeaveDetailApproversInfoProps) {
  const $ui = useAppUiText();
  const cachedTrail = getCachedLeaveDecisionTrail(r.id, r.status);
  const [trail, setTrail] = useState<LeaveDecisionTrail | null>(() => cachedTrail ?? null);
  const [loading, setLoading] = useState(() => !cachedTrail);
  const [reviewDecisions, setReviewDecisions] = useState<ApprovalReview["decisions"]>([]);

  useEffect(() => {
    if (!r.approval_instance_id) {
      setReviewDecisions([]);
      return;
    }
    let active = true;
    void approvalApi
      .getReview(r.approval_instance_id)
      .then((review) => {
        if (active) setReviewDecisions(review.decisions ?? []);
      })
      .catch(() => {
        if (active) setReviewDecisions([]);
      });
    return () => {
      active = false;
    };
  }, [r.approval_instance_id, r.status]);

  // The server owns this answer: it reads the frozen policy snapshot and the
  // immutable decision log. Resolving a flow in the browser would show a chain
  // for requests that never went through approval.
  useEffect(() => {
    const existing = getCachedLeaveDecisionTrail(r.id, r.status);
    if (existing) {
      setTrail(existing);
      setLoading(false);
      // Finalized requests do not change; pending ones revalidate silently in the background.
      if (r.status.toLowerCase() !== "pending") return;
    } else {
      setLoading(true);
    }

    let active = true;
    fetchLeaveDecisionTrail(r.id, r.status)
      .then((data) => {
        if (active) setTrail(data);
      })
      .catch(() => {
        if (active && !existing) setTrail({ available: false, steps: [] });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [r.id, r.status]);

  const avatarSources = useMemo(
    () => (trail?.steps || []).flatMap((step) => step.participants.map((p) => p.avatarUrl || "")).filter(Boolean),
    [trail]
  );
  const resolvedAvatars = useStorageImages(avatarSources);

  const stages = useMemo(() => {
    const grouped = new Map<number, LeaveDecisionTrailStep[]>();
    for (const step of trail?.steps || []) {
      const list = grouped.get(step.step) || [];
      list.push(step);
      grouped.set(step.step, list);
    }
    return [...grouped.entries()].sort(([a], [b]) => a - b);
  }, [trail]);

  let unavailableMessage = $ui("Recorded directly without approval.");
  if (trail?.legacy) {
    unavailableMessage = $ui("No approval chain was recorded for this request.");
  } else if (trail?.reason) {
    unavailableMessage = $ui("Approval chain is unavailable because the configured flow could not be resolved.");
  }

  let content: ReactNode;
  if (loading) {
    content = (
      <div className="py-5 text-center text-xs text-slate-400">{$ui("Loading...")}</div>
    );
  } else if (!trail?.available || stages.length === 0) {
    content = (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
        {unavailableMessage}
      </div>
    );
  } else {
    content = stages.map(([stepNumber, steps]) => (
            <div key={stepNumber} className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="bg-[#5b9bd5] px-4 py-2 text-center text-xs font-medium text-white">
                {$ui("Step")} {stepNumber}
              </div>

              <div className="bg-white dark:bg-slate-900">
                {steps.map((step, stepIndex) => (
                  <div key={step.id}>
                    {stepIndex > 0 && (
                      <div className="border-b border-slate-100 py-1 pl-10 text-[10px] font-medium uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        {step.condition}
                      </div>
                    )}
                    {step.participants.map((participant, index) => {
                      const badge = participantBadge(participant, step, r.status);
                      const avatarUrl = participant.avatarUrl
                        ? resolvedAvatars.get(participant.avatarUrl)
                        : undefined;

                      return (
                        <div key={participant.id}>
                          {index > 0 && (
                            <div className="border-b border-slate-100 py-1 pl-10 text-[10px] font-medium uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                              {$ui(WITHIN_STEP_SEPARATOR)}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-3 border-l-2 border-[#5b9bd5] border-b border-b-slate-100 px-3 py-2.5 dark:border-b-slate-800">
                            <div className="flex min-w-0 items-center gap-3">
                              {avatarUrl ? (
                                <img
                                  src={avatarUrl}
                                  alt={participant.name}
                                  className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                                />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                  {participant.name[0]}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold text-slate-700 dark:text-slate-100">{participant.name}</div>
                                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{participant.role}</div>
                              </div>
                            </div>

                            <div className="shrink-0">
                              <span className={`inline-block rounded-sm px-2.5 py-0.5 text-[10px] font-medium text-white ${badge.className}`}>
                                {$ui(badge.label)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          ));
  }

  const decisionHistory = useMemo(() => {
    if (reviewDecisions.length > 0) {
      return reviewDecisions.map((d) => ({
        key: `${d.at}:${d.step}`,
        reviewer: d.reviewer,
        action: d.action,
        at: d.at,
        remark: d.remark,
      }));
    }
    const items: Array<{ key: string; reviewer: string; action: string; at: string; remark: string }> = [];
    for (const step of trail?.steps || []) {
      const names = new Map(step.participants.map((p) => [p.id, p.name]));
      for (const decision of step.decisions) {
        items.push({
          key: `${decision.createdAt}:${step.step}:${decision.employeeId}`,
          reviewer: names.get(decision.employeeId) || decision.employeeId,
          action: decision.action,
          at: decision.createdAt,
          remark: decision.note || "",
        });
      }
    }
    return items;
  }, [reviewDecisions, trail]);

  return (
    <LeaveSectionCard title={$ui("Approvers Info")}>
      <div className="mt-4 space-y-5">{content}</div>
      {decisionHistory.length > 0 && (
        <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {$ui("Decision History")}
          </h3>
          <ol className="space-y-2 text-sm">
            {decisionHistory.map((decision) => (
              <li
                key={decision.key}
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
