import { useState } from "react";
import { Link } from "react-router-dom";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useUiText } from "@/hooks/useUiText";
import { ApprovalReviewContent } from "./ApprovalReviewPage";

/** Button that opens the approval review for an approval instance in a panel sliding in from the right. */
export function ApprovalReviewLink({ id }: { id: string }) {
  const $ui = useUiText();
  const [open, setOpen] = useState(false);
  const reviewPath = `/approval-review/${encodeURIComponent(id)}`;

  return <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
    <DialogPrimitive.Trigger asChild>
      <button type="button" className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold text-primary hover:bg-muted">
        <i aria-hidden="true" className="ri-git-branch-line" />{$ui("View Approval Flow")}
      </button>
    </DialogPrimitive.Trigger>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className="fixed inset-y-0 right-0 z-50 flex h-full w-full max-w-2xl flex-col border-l border-border bg-background shadow-2xl duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right"
      >
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <DialogPrimitive.Title className="text-lg font-bold">{$ui("Review Approval Request")}</DialogPrimitive.Title>
          <div className="flex items-center gap-2">
            <Link to={reviewPath} onClick={() => setOpen(false)} className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
              <i aria-hidden="true" className="ri-external-link-line" />{$ui("Open full page")}
            </Link>
            <DialogPrimitive.Close className="cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
              <i aria-hidden="true" className="ri-close-line text-lg" />
              <span className="sr-only">{$ui("Close")}</span>
            </DialogPrimitive.Close>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-5">
          {open && <ApprovalReviewContent id={id} embedded />}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>;
}
