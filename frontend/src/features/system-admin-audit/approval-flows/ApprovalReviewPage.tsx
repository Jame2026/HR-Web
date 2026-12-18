import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { approvalApi, approvalRequestPath, expandApprovalDisplaySteps, type ApprovalReview } from "./api";
import { inputClass, primaryClass, secondaryClass } from "./styles";

const statusLabels: Record<string, string> = { pending: "Pending", approved: "Approved", rejected: "Rejected", voided: "Voided", cancelled: "Cancelled" };
const actionLabels = { approve: "Approve", reject: "Reject", cancel: "Cancel Request", void: "Voided" };
const confirmLabels = { approve: "Confirm Approval", reject: "Confirm Rejection", cancel: "Confirm Cancellation" };

/** Safe link for an attachment: an absolute http(s) URL, or null for anything else. */
function safeAttachmentUrl(value: string) {
  try {
    const url = /^\/(?![\\/])/.test(value) ? new URL(value, window.location.origin) : new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch { return null; }
}

/** Review page for one approval: request summary, steps, history, and approve / reject / cancel actions. */
export default function ApprovalReviewPage() {
  const { id } = useParams();
  return <ApprovalReviewContent id={id} />;
}

/** Approval review body, shared by the full page and the side panel. `embedded` drops the page-level width and title. */
export function ApprovalReviewContent({ id, embedded = false }: { id?: string; embedded?: boolean }) {
  const $ui = useUiText();
  const [review, setReview] = useState<ApprovalReview>();
  const [error, setError] = useState("");
  const [action, setAction] = useState<keyof typeof confirmLabels>();
  const [remark, setRemark] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (id) void approvalApi.getReview(id).then(value => { if (active) setReview(value); }).catch((cause: Error) => { if (active) setError(cause.message); });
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

  if (!review || review.id !== id) return <p role={error ? "alert" : "status"} className="text-sm">{error || $ui("Loading...")}</p>;
  const requestPath = approvalRequestPath(review.module, review.requestId);

  const Wrapper = embedded ? "div" : "main";
  return <Wrapper className={embedded ? "space-y-5" : "space-y-5 p-4 pb-10 sm:p-7 lg:p-8"}>
    {!embedded && <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{$ui("Review Approval Request")}</h1>
      <Link to={requestPath} className={secondaryClass}>{$ui("Open request")}</Link>
    </div>}
    {error && <p role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{review.summary.title}</h2>
        <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium">{$ui(statusLabels[review.status] || review.status)}</span>
      </div>
      <dl className="grid grid-cols-[minmax(5rem,10rem)_minmax(0,1fr)] gap-2 text-sm">
        {review.summary.employeeName && <><dt className="text-muted-foreground">{$ui("Employee Name")}</dt><dd>{review.summary.employeeName}</dd></>}
        {review.summary.fields.map(field => <div key={field.label} className="contents"><dt className="text-muted-foreground">{$ui(field.label)}</dt><dd className="break-words whitespace-pre-wrap">{field.value || "—"}</dd></div>)}
      </dl>
      {review.summary.attachments?.map(attachment => {
        const url = safeAttachmentUrl(attachment.url);
        return url ? <a key={url} href={url} target="_blank" rel="noreferrer" className="block text-sm text-primary underline">{attachment.name}</a> : null;
      })}
    </section>
    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <h2 className="font-semibold">{review.name}</h2>
      <ol className="divide-y divide-border rounded-lg border border-border">
        {expandApprovalDisplaySteps(review.stages).map(stage => <li key={`${stage.stageNumber}-${stage.step}`} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm">
          <div><strong>{$ui("Step")} {stage.step} · {stage.mode}</strong><p className="mt-1 text-muted-foreground">{stage.reviewers.join(", ")}</p></div>
          {review.currentStep === stage.stageNumber && <span className="text-primary">{$ui("Current step")}</span>}
        </li>)}
      </ol>
      {review.decisions.length > 0 && <ol className="space-y-2 text-sm">
        {review.decisions.map(decision => <li key={`${decision.at}:${decision.step}`} className="rounded-md bg-muted/40 px-3 py-2">
          <div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{decision.reviewer} · {$ui(actionLabels[decision.action as keyof typeof actionLabels] || decision.action)}</span>
            <time dateTime={decision.at} className="text-muted-foreground">{new Date(decision.at).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh" })}</time></div>
          <p className="whitespace-pre-wrap break-words text-muted-foreground">{decision.remark}</p>
        </li>)}
      </ol>}
      {action ? <form className="space-y-3 border-t border-border pt-4" onSubmit={event => { event.preventDefault(); void submit(); }}>
        <label className="block space-y-1 text-sm"><span>{$ui("Remark")}</span><textarea className={inputClass} value={remark} onChange={event => setRemark(event.target.value)} rows={3} required maxLength={2000} /></label>
        <div className="flex gap-2"><button type="submit" className={primaryClass} disabled={busy || !remark.trim()}>{$ui(confirmLabels[action])}</button><button type="button" className={secondaryClass} disabled={busy} onClick={() => setAction(undefined)}>{$ui("Back")}</button></div>
      </form> : <div className="flex flex-wrap gap-2">
        {review.canDecide && <><button className={primaryClass} onClick={() => setAction("approve")}>{$ui("Approve")}</button><button className={secondaryClass} onClick={() => setAction("reject")}>{$ui("Reject")}</button></>}
        {review.canCancel && <button className={secondaryClass} onClick={() => setAction("cancel")}>{$ui("Cancel Request")}</button>}
      </div>}
    </section>
  </Wrapper>;
}
