import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { OfferLetter } from "../../types";
import { toast } from "@/components/Toast";
import { decideFlowOffer } from "../../services/offers/offerFlow";

export const OfferFlowActions = memo(function OfferFlowActions({ offer }: { offer: OfferLetter }) {
  const $ui = useAppUiText();
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!offer.flow_can_decide) {
    return (
      <span className="rounded-md border border-border bg-muted px-2.5 py-1 text-[11px] font-bold text-foreground">
        {$ui("Waiting for approval")}
      </span>
    );
  }

  const decide = async (action: "approve" | "reject") => {
    if (action === "reject" && !comment.trim()) {
      toast.error($ui("Enter a reason to reject."));
      return;
    }
    setSubmitting(true);
    try {
      await decideFlowOffer(offer.id, action, comment.trim());
      setComment("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : $ui("Failed to save the decision."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <input
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={2000}
        aria-label={$ui("Comment")}
        placeholder={$ui("Comment (required to reject)")}
        className="min-w-48 rounded-lg border border-border bg-white px-2.5 py-1 text-xs text-foreground focus:border-primary focus:outline-none dark:bg-slate-800"
      />
      <button type="button" disabled={submitting} onClick={() => decide("approve")} className="cursor-pointer rounded-lg bg-primary px-3 py-1 text-xs font-bold text-primary-foreground disabled:opacity-60">
        {$ui("Approve")}
      </button>
      <button type="button" disabled={submitting} onClick={() => decide("reject")} className="cursor-pointer rounded-lg border border-border px-3 py-1 text-xs font-bold text-rose-600 disabled:opacity-60">
        {$ui("Reject")}
      </button>
    </div>
  );
});
