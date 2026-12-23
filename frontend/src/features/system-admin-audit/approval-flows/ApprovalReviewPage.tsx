import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { approvalApi, approvalRequestPath, expandApprovalDisplaySteps, type ApprovalReview } from "./api";
import { inputClass, primaryClass, secondaryClass } from "./styles";

const statusLabels: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  voided: "Voided",
  cancelled: "Cancelled",
};

const statusPillClasses: Record<string, string> = {
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
  voided: "bg-slate-100 text-slate-700 border-slate-200",
  cancelled: "bg-slate-100 text-slate-700 border-slate-200",
};

const actionLabels = { approve: "Approve", reject: "Reject", cancel: "Cancel Request", void: "Voided" };
const confirmLabels = { approve: "Confirm Approval", reject: "Confirm Rejection", cancel: "Confirm Cancellation" };

/** Safe link for an attachment: an absolute http(s) URL, or null for anything else. */
function safeAttachmentUrl(value: string) {
  try {
    const url = /^\/(?![\\/])/.test(value) ? new URL(value, window.location.origin) : new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function formatIsoDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function splitReasonMeta(raw: string): { reason: string; remark: string; attachmentUrl: string } {
  let reason = raw || "";
  let remark = "";
  let attachmentUrl = "";

  const remarkMatch = /\[Remark:\s*([^\]]*)\]/i.exec(reason);
  if (remarkMatch) {
    remark = remarkMatch[1].trim();
    reason = reason.replace(remarkMatch[0], "").trim();
  }

  const attachMatch = /\[Attachment:\s*([^\]]*)\]/i.exec(reason);
  if (attachMatch) {
    attachmentUrl = attachMatch[1].trim();
    reason = reason.replace(attachMatch[0], "").trim();
  }

  return { reason: reason.replace(/\n{3,}/g, "\n\n").trim(), remark, attachmentUrl };
}

function fileBadgeMeta(name: string, url: string) {
  const ext = (name.split(".").pop() || url.split("?")[0].split(".").pop() || "FILE").toUpperCase();
  const isPdf = ext === "PDF";
  const isImage = ["JPG", "JPEG", "PNG", "WEBP", "GIF", "BMP", "SVG"].includes(ext);
  return {
    label: isImage ? "IMG" : ext,
    icon: isPdf ? "ri-file-pdf-2-line" : isImage ? "ri-image-line" : "ri-file-text-line",
    boxClass: isPdf
      ? "bg-rose-50 text-rose-600 border-rose-100"
      : isImage
        ? "bg-emerald-50 text-emerald-600 border-emerald-100"
        : "bg-muted text-muted-foreground border-border",
    labelClass: isPdf ? "text-rose-600" : isImage ? "text-emerald-600" : "text-muted-foreground",
  };
}

/** Review page for one approval: request summary, steps, history, and approve / reject / cancel actions. */
export default function ApprovalReviewPage() {
  const { id } = useParams();
  return <ApprovalReviewContent id={id} />;
}

/** Approval review body, shared by the full page and embedded contexts. */
export function ApprovalReviewContent({ id, embedded = false }: Readonly<{ id?: string; embedded?: boolean }>) {
  const $ui = useUiText();
  const navigate = useNavigate();
  const [review, setReview] = useState<ApprovalReview>();
  const [error, setError] = useState("");
  const [action, setAction] = useState<keyof typeof confirmLabels>();
  const [remark, setRemark] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (id) {
      void approvalApi
        .getReview(id)
        .then((value) => { if (active) setReview(value); })
        .catch((cause: Error) => { if (active) setError(cause.message); });
    }
    return () => { active = false; };
  }, [id]);

  async function submit() {
    if (!review || !action || !remark.trim()) return;
    setBusy(true);
    setError("");
    try {
      await approvalApi.submitDecision(review.id, action, remark.trim(), review.version);
      setAction(undefined);
      setRemark("");
      setReview(await approvalApi.getReview(review.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : $ui("Unable to save decision"));
      const current = await approvalApi.getReview(review.id).catch(() => null);
      if (current) setReview(current);
    } finally {
      setBusy(false);
    }
  }

  if (!review || review.id !== id) {
    return (
      <div className={embedded ? "py-6" : "min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5"}>
        <p role={error ? "alert" : "status"} className="text-sm text-muted-foreground">
          {error || $ui("Loading...")}
        </p>
      </div>
    );
  }

  const requestPath = approvalRequestPath(review.module, review.requestId);
  const pillClass = statusPillClasses[review.status] || "bg-muted text-foreground border-border";

  // Split embedded [Remark: ...] / [Attachment: ...] out of Reason cleanly.
  const displayFields: Array<{ label: string; value: string }> = [];
  const extractedAttachments: Array<{ name: string; url: string }> = [];
  let hasRemarkField = review.summary.fields.some((f) => f.label.toLowerCase() === "remark");
  let extractedRemark = "";

  for (const field of review.summary.fields) {
    if (field.label.toLowerCase() === "reason" && field.value) {
      const parsed = splitReasonMeta(field.value);
      displayFields.push({ label: field.label, value: parsed.reason || "—" });
      if (parsed.remark && !hasRemarkField) {
        extractedRemark = parsed.remark;
        hasRemarkField = true;
      }
      if (parsed.attachmentUrl) {
        const fileName = decodeURIComponent(parsed.attachmentUrl.split("?")[0].split("/").pop() || "Attachment");
        extractedAttachments.push({ name: fileName, url: parsed.attachmentUrl });
      }
    } else {
      displayFields.push({ label: field.label, value: field.value ? formatIsoDate(field.value) : "—" });
    }
  }
  if (extractedRemark) {
    displayFields.push({ label: "Remark", value: extractedRemark });
  }

  const attachments = [...(review.summary.attachments ?? []), ...extractedAttachments]
    .map((attachment) => ({ ...attachment, href: safeAttachmentUrl(attachment.url) }))
    .filter((attachment): attachment is { name: string; url: string; href: string } => Boolean(attachment.href))
    .filter((attachment, idx, arr) => arr.findIndex((item) => item.href === attachment.href) === idx);

  const Wrapper = embedded ? "div" : "main";
  return (
    <Wrapper className={embedded ? "space-y-4 font-sans" : "min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5 space-y-4 font-sans"}>
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {$ui("Review Approval Request")}
          </h1>
          <div className="flex items-center gap-2">
            <Link
              to={requestPath}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <i aria-hidden="true" className="ri-external-link-line text-sm" />
              {$ui("Open request")}
            </Link>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-accent cursor-pointer"
            >
              <i aria-hidden="true" className="ri-arrow-left-line text-sm" />
              {$ui("Back")}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {/* REQUEST INFO */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs">
        <h2 className="border-b border-border pb-3 mb-3 text-sm font-bold uppercase tracking-wider text-[#0284c7]">
          {$ui("REQUEST INFO")}
        </h2>

        <dl className="text-sm">
          <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
            <dt className="font-medium text-muted-foreground">{$ui("Request")}</dt>
            <dd className="text-foreground">{review.summary.title}</dd>
          </div>
          {review.summary.employeeName && (
            <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
              <dt className="font-medium text-muted-foreground">{$ui("Employee Name")}</dt>
              <dd className="text-foreground">{review.summary.employeeName}</dd>
            </div>
          )}
          {displayFields.map((field) => (
            <div key={field.label} className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
              <dt className="font-medium text-muted-foreground">{$ui(field.label)}</dt>
              <dd className="break-words whitespace-pre-wrap text-foreground">{field.value || "—"}</dd>
            </div>
          ))}
          <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-4">
            <dt className="font-medium text-muted-foreground">{$ui("Status")}</dt>
            <dd>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold ${pillClass}`}>
                <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                {$ui(statusLabels[review.status] || review.status)}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      {/* APPROVERS INFO */}
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#0284c7]">
            {$ui("APPROVERS INFO")}
          </h2>
          <span className="text-xs font-medium text-muted-foreground">{review.name}</span>
        </div>

        <div className="space-y-3">
          {expandApprovalDisplaySteps(review.stages).map((stage) => {
            const isCurrent = review.openSteps?.includes(stage.stageNumber) ?? review.currentStep === stage.stageNumber;
            const initials = (stage.reviewers[0] || "?").trim().charAt(0).toUpperCase();
            return (
              <div key={`${stage.stageNumber}-${stage.step}`} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="bg-[#5b9bd5] px-4 py-2 text-center text-xs font-semibold text-white">
                  {$ui("Step")} {stage.step} · {stage.mode}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-xs font-bold text-foreground">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {stage.reviewers.join(", ") || "—"}
                      </p>
                      <p className="text-xs text-muted-foreground">{stage.mode}</p>
                    </div>
                  </div>
                  {isCurrent && (
                    <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                      {$ui("Current step")}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {review.decisions.length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {$ui("Decision History")}
            </h3>
            <ol className="space-y-2 text-sm">
              {review.decisions.map((decision) => (
                <li key={`${decision.at}:${decision.step}`} className="rounded-xl border border-border bg-muted/30 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-foreground">
                      {decision.reviewer} · {$ui(actionLabels[decision.action as keyof typeof actionLabels] || decision.action)}
                    </span>
                    <time dateTime={decision.at} className="text-xs text-muted-foreground">
                      {new Date(decision.at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" })}
                    </time>
                  </div>
                  {decision.remark && (
                    <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
                      {decision.remark}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}

        {action ? (
          <form className="space-y-3 border-t border-border pt-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-foreground">{$ui("Remark")}</span>
              <textarea
                className={inputClass}
                value={remark}
                onChange={(event) => setRemark(event.target.value)}
                rows={3}
                required
                maxLength={2000}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={primaryClass} disabled={busy || !remark.trim()}>
                {$ui(confirmLabels[action])}
              </button>
              <button type="button" className={secondaryClass} disabled={busy} onClick={() => setAction(undefined)}>
                {$ui("Back")}
              </button>
            </div>
          </form>
        ) : (review.canDecide || review.canCancel) && (
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            {review.canDecide && (
              <>
                <button type="button" className={primaryClass} onClick={() => setAction("approve")}>{$ui("Approve")}</button>
                <button type="button" className={secondaryClass} onClick={() => setAction("reject")}>{$ui("Reject")}</button>
              </>
            )}
            {review.canCancel && (
              <button type="button" className={secondaryClass} onClick={() => setAction("cancel")}>{$ui("Cancel Request")}</button>
            )}
          </div>
        )}
      </section>

      {/* ATTACHMENT INFO */}
      {attachments.length > 0 && (
        <section className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5 sm:px-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#0284c7]">
              {$ui("ATTACHMENT INFO")}
            </h2>
          </div>
          <div className="divide-y divide-border">
            {attachments.map((attachment) => {
              const meta = fileBadgeMeta(attachment.name, attachment.href);
              return (
                <div key={attachment.href} className="flex items-center justify-between gap-4 bg-muted/20 px-5 py-3 sm:px-6">
                  <a
                    href={attachment.href}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex min-w-0 items-center gap-3.5"
                  >
                    <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg border ${meta.boxClass}`}>
                      <i className={`${meta.icon} text-lg`} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground group-hover:text-sky-700 group-hover:underline">
                        {attachment.name}
                      </p>
                      <p className={`text-xs font-semibold uppercase ${meta.labelClass}`}>{meta.label}</p>
                    </div>
                  </a>
                  <a
                    href={attachment.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-50"
                  >
                    <i className="ri-external-link-line text-sm" aria-hidden="true" />
                    <span>{$ui("View")}</span>
                  </a>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </Wrapper>
  );
}
