import { EmployeeAvatar } from "@/features/leave-holidays/leave/components/requests/EmployeeAvatar";
import { useStorageImage } from "@/hooks/useStorageImage";
import { AvatarImageWithFallback } from "@/shared/components/AvatarImageWithFallback";
import { useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
import { ApprovalReviewLink } from "./ApprovalReviewLink";
import { approvalApi, expandApprovalDisplaySteps, type ApprovalReview } from "./api";
import { findStepDecision } from "./approvalDisplaySteps";
import type { ApprovalProgress } from "./types";

type RowStatus = { label: string; tone: string; at?: string; remark?: string };

const tones = {
  approved: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  rejected: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  cancelled: "bg-muted text-muted-foreground",
  waiting: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  idle: "text-muted-foreground",
};
const decisionLabels: Record<string, [string, string]> = {
  approve: ["Approved", tones.approved],
  endorse: ["Endorsed", tones.approved],
  reject: ["Rejected", tones.rejected],
  cancel: ["Cancelled", tones.cancelled],
  void: ["Voided", tones.cancelled],
};

/** Text style for the condition cell: a CC chip, amber for OR, violet for AND. */
function conditionTextClass(mode: string) {
  if (mode === "CC") return "inline-flex rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300";
  return mode === "OR" ? "text-amber-600 dark:text-amber-400" : "text-violet-600 dark:text-violet-400";
}

/** Work out one row's state from the saved decisions and where the flow is now. */
function stepRowStatus(review: ApprovalProgress, stageNumber: number, mode: string, reviewers: string[]): RowStatus {
  const decision = findStepDecision(review.decisions, stageNumber, reviewers);
  if (decision) {
    const [label, tone] = decisionLabels[decision.action] ?? [decision.action, tones.idle];
    return { label, tone, at: decision.at, remark: decision.remark };
  }
  if (review.status === "pending") {
    if (mode === "CC") return { label: "Will be notified", tone: tones.idle };
    const settledByAnother = mode === "OR"
      && review.decisions.some(item => item.step === stageNumber && item.action === "approve");
    return settledByAnother ? { label: "Skipped", tone: tones.idle } : { label: "Waiting", tone: tones.waiting };
  }
  if (mode === "CC") return { label: "Notified", tone: tones.idle };
  return { label: "Skipped", tone: tones.idle };
}

/**
 * Inline view of a request's approval flow: each step, its reviewers, and who approved, rejected or voided it.
 * `refreshKey` reloads the flow when the request changes (e.g. after a decision).
 */
export function ApprovalFlowSummary({ id, refreshKey }: { id: string; refreshKey?: string }) {
  const $ui = useUiText();
  const [result, setResult] = useState<{ key: string; review?: ApprovalReview; error?: string }>();
  const key = `${id}:${refreshKey ?? ""}`;

  useEffect(() => {
    let active = true;
    void approvalApi.getReview(id)
      .then(review => { if (active) setResult({ key, review }); })
      .catch((cause: Error) => { if (active) setResult({ key, error: cause.message }); });
    return () => { active = false; };
  }, [id, key]);

  if (result?.key !== key) return <p role="status" className="py-2 text-muted-foreground">{$ui("Loading approval flow...")}</p>;
  if (!result.review) return <div className="space-y-2"><p role="alert" className="text-destructive">{result.error}</p><ApprovalReviewLink id={id} /></div>;
  return <ApprovalProgressTable review={result.review} reviewId={id} />;
}

function ReviewerAvatar({ name, url }: { name: string; url?: string | null }) {
  const src = useStorageImage(url);
  return (
    <AvatarImageWithFallback src={src} className="size-[65px] shrink-0 rounded-full border border-border object-cover">
      <EmployeeAvatar employee={{ display_name: name }} size={65} />
    </AvatarImageWithFallback>
  );
}

function ReviewerNames({ profiles, step, names }: {
  profiles: ApprovalProgress["reviewerProfiles"]; step: number; names: string[];
}) {
  const $ui = useUiText();
  if (!profiles?.length) return <>{names.join(", ")}</>;
  return <div className="space-y-2">
    {names.flatMap(name => {
      const matches = profiles.filter(profile => profile.step === step && profile.name === name);
      return (matches.length ? matches : [undefined]).map((profile, index) => (
        <div key={`${name}-${index}`} className="flex items-center gap-2.5">
          <ReviewerAvatar name={name} url={profile?.avatar_url} />
          <div className="space-y-1 leading-tight">
            <div>{name}</div>
            <div className="text-[11px] font-normal text-muted-foreground">{profile?.position?.trim() || "—"}</div>
            <div className="text-[11px] font-normal text-muted-foreground">
              {profile?.division?.trim()
                ? `${profile.division.trim()} ${$ui("Div.")}`
                : profile?.department?.trim() ? `${profile.department.trim()} ${$ui("Dept.")}` : "—"}
            </div>
          </div>
        </div>
      ));
    })}
  </div>;
}

export function ApprovalProgressTable({ review, reviewId, showRemark = Boolean(reviewId) }: {
  review: ApprovalProgress; reviewId?: string; showRemark?: boolean;
}) {
  const $ui = useUiText();
  const rows = expandApprovalDisplaySteps(review.stages);
  const profileLayout = Boolean(review.reviewerProfiles && showRemark);
  const dateFormat = new Intl.DateTimeFormat(review.reviewerProfiles ? getUiLocale("en-GB") : "en-GB", {
    timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: Boolean(review.reviewerProfiles),
  });
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches,
  );
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  if (isMobile) {
    return (
      <div className="space-y-3">
        {rows.map(row => {
          const status = stepRowStatus(review, row.stageNumber, row.mode, row.reviewers);
          return (
            <div key={`${row.stageNumber}-${row.step}`} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="bg-[#5b9bd5] px-3 py-1.5 text-center text-xs font-semibold text-white">
                {$ui("Step")} {row.step} · {row.mode}
              </div>
              <div className="space-y-2 px-3 py-2.5">
                <ReviewerNames profiles={review.reviewerProfiles} step={row.stageNumber} names={row.reviewers} />
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex px-2 py-0.5 text-[11px] font-medium ${status.tone}`}>{$ui(status.label)}</span>
                  {status.at && (
                    <span className="text-[11px] tabular-nums text-muted-foreground">{dateFormat.format(new Date(status.at))}</span>
                  )}
                </div>
                {showRemark && status.remark && (
                  <p className="whitespace-pre-wrap break-words text-[11px] text-muted-foreground">{status.remark}</p>
                )}
              </div>
            </div>
          );
        })}
        {rows.length === 0 && (
          <p className="py-2 text-xs text-muted-foreground">{$ui("No approval steps")}</p>
        )}
      </div>
    );
  }

  return <div className="space-y-3">
    {(review.name || reviewId) && <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs font-semibold text-muted-foreground">{review.name}</p>
      {reviewId && <ApprovalReviewLink id={reviewId} />}
    </div>}
    <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-2xs">
      <table className={`w-full border-collapse text-left text-xs ${profileLayout ? "min-w-[1380px] table-fixed [overflow-wrap:anywhere]" : ""}`}>
        <thead className="border-b border-border bg-muted font-semibold text-foreground">
          <tr>
            <th scope="col" className="w-12 px-3 py-2.5 text-center">{$ui("No.", { context: "row_number" })}</th>
            <th scope="col" className={`whitespace-nowrap px-3 py-2.5 ${profileLayout ? "w-[200px]" : "w-44 min-w-44"}`}>{$ui("Approval condition")}</th>
            <th scope="col" className={`px-3 py-2.5 ${profileLayout ? "w-[400px]" : ""}`}>{$ui("Approver")}</th>
            <th scope="col" className={`px-3 py-2.5 ${profileLayout ? "w-[200px]" : "w-32"}`}>{$ui("Status")}</th>
            <th scope="col" className={`px-3 py-2.5 ${profileLayout ? "w-[220px]" : "w-40"}`}>{$ui("Date")}</th>
            {showRemark && <th scope="col" className="px-3 py-2.5">{$ui("Remark")}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(row => {
            const status = stepRowStatus(review, row.stageNumber, row.mode, row.reviewers);
            return <tr key={`${row.stageNumber}-${row.step}`} className={review.status === "pending" && (review.openSteps?.includes(row.stageNumber) ?? review.currentStep === row.stageNumber) ? "bg-amber-50/40 dark:bg-amber-950/20" : undefined}>
              <td className="px-3 py-2.5 text-center text-muted-foreground">{row.step}</td>
              <td className="px-3 py-2.5 font-bold"><span className={conditionTextClass(row.mode)}>{row.mode}</span></td>
              <td className="px-3 py-2.5 font-medium text-foreground">
                <ReviewerNames profiles={review.reviewerProfiles} step={row.stageNumber} names={row.reviewers} />
              </td>
              <td className="px-3 py-2.5"><span className={`inline-flex px-2 py-0.5 text-[11px] font-medium ${status.tone}`}>{$ui(status.label)}</span></td>
              <td className="px-3 py-2.5 tabular-nums text-muted-foreground">{status.at ? dateFormat.format(new Date(status.at)) : "—"}</td>
              {showRemark && <td className="px-3 py-2.5 whitespace-pre-wrap break-words text-muted-foreground">{status.remark || "—"}</td>}
            </tr>;
          })}
        </tbody>
      </table>
    </div>
  </div>;
}
