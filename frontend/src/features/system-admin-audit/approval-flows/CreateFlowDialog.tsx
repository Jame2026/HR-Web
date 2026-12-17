import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import type { FlowCondition } from "./useApprovalSettingsUrl";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; onChoose: (condition: FlowCondition) => void };

/** First step of Create Approval Flow: choose whether the reviewer groups are joined by AND or OR. */
export function CreateFlowDialog({ open, onOpenChange, onChoose }: Props) {
  const $ui = useUiText();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-[34rem] gap-5 rounded-xl p-5 sm:gap-7 sm:p-8" aria-describedby={undefined}
        onCloseAutoFocus={event => {
          event.preventDefault();
          (document.getElementById("create-approval-flow") ?? document.getElementById("approval-flow-name"))?.focus();
        }}>
        <DialogTitle className="pr-8 text-lg sm:text-xl">{$ui("Create Approval Flow")}</DialogTitle>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {(["AND", "OR"] as const).map(condition => (
            <button key={condition} type="button"
              className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-3 text-center hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-44 sm:p-5"
              onClick={() => onChoose(condition)}>
              <span className="text-lg font-semibold text-primary sm:text-xl">{condition}</span>
              <span className="text-xs text-muted-foreground sm:text-sm">{$ui(condition === "AND" ? "All reviewer groups" : "Any reviewer group")}</span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
