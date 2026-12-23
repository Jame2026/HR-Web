import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { AuditLog } from "../../types";

interface AuditDeleteModalsProps {
  logToDelete: AuditLog | null;
  setLogToDelete: (log: AuditLog | null) => void;
  confirmSingleDelete: () => Promise<void>;
  showBulkDeleteModal: boolean;
  setShowBulkDeleteModal: (show: boolean) => void;
  confirmBulkDelete: () => Promise<void>;
  selectedCount: number;
  isDeleting: boolean;
}

export const AuditDeleteModals: React.FC<AuditDeleteModalsProps> = ({
  logToDelete,
  setLogToDelete,
  confirmSingleDelete,
  showBulkDeleteModal,
  setShowBulkDeleteModal,
  confirmBulkDelete,
  selectedCount,
  isDeleting,
}) => {
  const $ui = useAppUiText();
  return (
    <>
      {/* Single Item Delete Confirmation Modal */}
      {logToDelete && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center sm:justify-end sm:pr-[clamp(16px,3vw,48px)] bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              <i className="ri-error-warning-line text-lg text-destructive" aria-hidden="true" />
              {$ui("Confirm action")}
            </div>
            <h3 className="text-base font-semibold text-foreground">{$ui("Delete this record?")}</h3>
            <p className="mt-3 break-words text-sm leading-6 text-muted-foreground">
              {$ui("Are you sure you want to delete this audit record? This action cannot be undone.")}
            </p>
            <div className="mt-3 rounded-md border border-border bg-muted p-3 text-xs text-foreground space-y-1">
              <div className="font-semibold text-foreground break-words">{logToDelete.description}</div>
              <div className="text-muted-foreground">
                {$ui("Actor:")} {logToDelete.actor_name} · {$ui("BU:")}{" "}
                {logToDelete.branches?.name || (logToDelete.metadata?.business_unit as string) || $ui("General")}
              </div>
            </div>
            <div className="mt-6 flex gap-2 max-[360px]:flex-col">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setLogToDelete(null)}
                className="min-h-10 flex-1 rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
              >{$ui("Cancel")}</button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmSingleDelete}
                className="min-h-10 flex-1 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? $ui("Deleting...") : $ui("Delete")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center sm:justify-end sm:pr-[clamp(16px,3vw,48px)] bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              <i className="ri-error-warning-line text-lg text-destructive" aria-hidden="true" />
              {$ui("Confirm action")}
            </div>
            <h3 className="text-base font-semibold text-foreground">
              {$ui("Delete {{value0}} records?", { value0: selectedCount })}
            </h3>
            <p className="mt-3 break-words text-sm leading-6 text-muted-foreground">
              {$ui("Are you sure you want to permanently delete the")}{" "}
              <span className="font-semibold text-foreground">{selectedCount}</span>{" "}
              {$ui("selected audit records? This action cannot be undone.")}
            </p>
            <div className="mt-6 flex gap-2 max-[360px]:flex-col">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowBulkDeleteModal(false)}
                className="min-h-10 flex-1 rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
              >{$ui("Cancel")}</button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmBulkDelete}
                className="min-h-10 flex-1 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? $ui("Deleting...") : $ui("Delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
