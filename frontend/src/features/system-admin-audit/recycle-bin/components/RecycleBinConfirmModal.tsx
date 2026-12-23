import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BinItem } from "../types";

interface RecycleBinConfirmModalProps {
  confirming: BinItem | BinItem[] | null;
  working: boolean;
  onCancel: () => void;
  onConfirm: (item: BinItem | BinItem[]) => void;
}

export const RecycleBinConfirmModal = memo(function RecycleBinConfirmModal({
  confirming,
  working,
  onCancel,
  onConfirm,
}: RecycleBinConfirmModalProps) {
  const $ui = useAppUiText();
  if (!confirming) return null;

  const isBulk = Array.isArray(confirming);
  const count = isBulk ? confirming.length : 1;
  const label = isBulk ? `${count} items` : `"${confirming.label}"`;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center sm:justify-end sm:pr-[clamp(16px,3vw,48px)] bg-slate-900/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="permanent-delete-title"
      onMouseDown={() => !working && onCancel()}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          <i className="ri-error-warning-line text-lg text-destructive" aria-hidden="true" />
          {$ui("Confirm action")}
        </div>
        <h2 id="permanent-delete-title" className="text-base font-semibold text-foreground">
          {isBulk ? $ui("Delete {{value0}} records?", { value0: count }) : $ui("Delete this record?")}
        </h2>
        <p className="mt-3 break-words text-sm leading-6 text-muted-foreground">
          {$ui("Are you sure you want to permanently delete")}{" "}
          <span className="font-semibold text-foreground">{$ui(label)}</span>? {$ui("This action cannot be undone.")}
        </p>
        <div className="mt-6 flex gap-2 max-[360px]:flex-col">
          <button
            type="button"
            onClick={onCancel}
            disabled={working}
            className="min-h-10 flex-1 rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            onClick={() => onConfirm(confirming)}
            disabled={working}
            className="min-h-10 flex-1 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
          >
            {working ? $ui("Deleting...") : $ui("Delete")}
          </button>
        </div>
      </div>
    </div>
  );
});
