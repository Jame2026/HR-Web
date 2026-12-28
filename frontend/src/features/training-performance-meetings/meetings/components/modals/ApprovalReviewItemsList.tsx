import { CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface ApprovalReviewItemsListProps {
  approvedReqs: string[];
  declinedReqs: string[];
  onToggleReq: (item: string) => void;
  approvedRef: string[];
  declinedRef: string[];
  onToggleRef: (item: string) => void;
}

export const ApprovalReviewItemsList = memo(function ApprovalReviewItemsList({
  approvedReqs,
  declinedReqs,
  onToggleReq,
  approvedRef,
  declinedRef,
  onToggleRef,
}: ApprovalReviewItemsListProps) {
  const $ui = useAppUiText();
  const allReqs = [...approvedReqs, ...declinedReqs];
  const allRef = [...approvedRef, ...declinedRef];

  return (
    <>
      {allReqs.length > 0 && (
        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Requested Equipment (")}{allReqs.length})
          </label>
          <div className="space-y-1 bg-muted p-2.5 rounded-2xl border border-border">
            {allReqs.map((item) => {
              const isApproved = approvedReqs.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => onToggleReq(item)}
                  className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                    isApproved
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-muted text-muted-foreground line-through"
                  }`}
                >
                  <span>{item}</span>
                  <span className="text-[10px] font-bold">
                    {isApproved ? <span className="inline-flex items-center gap-1"><CheckIcon className="size-4 shrink-0" aria-hidden="true" />{$ui("Approved")}</span> : <span className="inline-flex items-center gap-1"><XMarkIcon className="size-4 shrink-0" aria-hidden="true" />{$ui("Declined")}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {allRef.length > 0 && (
        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Refreshments (")}{allRef.length})
          </label>
          <div className="space-y-1 bg-muted p-2.5 rounded-2xl border border-border">
            {allRef.map((item) => {
              const isApproved = approvedRef.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => onToggleRef(item)}
                  className={`w-full px-2.5 py-1.5 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                    isApproved
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-muted text-muted-foreground line-through"
                  }`}
                >
                  <span>{item}</span>
                  <span className="text-[10px] font-bold">
                    {isApproved ? <span className="inline-flex items-center gap-1"><CheckIcon className="size-4 shrink-0" aria-hidden="true" />{$ui("Approved")}</span> : <span className="inline-flex items-center gap-1"><XMarkIcon className="size-4 shrink-0" aria-hidden="true" />{$ui("Declined")}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
});
