import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Shift } from "../../types";

interface DeleteShiftConfirmModalProps {
  show: boolean;
  onClose: () => void;
  selectedShift: Shift | null;
  submitting: boolean;
  onConfirm: () => Promise<void>;
}

export const DeleteShiftConfirmModal = memo(function DeleteShiftConfirmModal({
  show,
  onClose,
  selectedShift,
  submitting,
  onConfirm,
}: DeleteShiftConfirmModalProps) {
  const $ui = useAppUiText();
  if (!show || !selectedShift) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center sm:justify-end sm:pr-[clamp(16px,3vw,48px)] bg-slate-900/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          <i className="ri-error-warning-line text-lg text-destructive" aria-hidden="true" />
          {$ui("Confirm action")}
        </div>
        <h3 className="text-base font-semibold text-foreground">{$ui("Delete this record?")}</h3>
        <p className="mt-3 break-words text-sm leading-6 text-muted-foreground">
          {$ui("Are you sure you want to delete")}{" "}<span className="font-semibold text-foreground">"{selectedShift.name}"</span>? {$ui("Any assigned workers will be removed.")}
        </p>
        <div className="mt-6 flex gap-2 max-[360px]:flex-col">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-10 flex-1 rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="min-h-10 flex-1 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
          >
            {submitting ? $ui("Deleting...") : $ui("Delete")}
          </button>
        </div>
      </div>
    </div>
  );
});
