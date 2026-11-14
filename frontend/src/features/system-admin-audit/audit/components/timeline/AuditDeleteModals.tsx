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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
              <i className="ri-delete-bin-line text-2xl" />
            </div>
            <h3 className="text-lg font-bold text-foreground mb-1">{$ui("Delete Audit Entry")}</h3>
            <p className="text-sm text-muted-foreground mb-4">{$ui("Are you sure you want to delete this audit record? This action will permanently remove it from the audit log.")}</p>

            <div className="p-3 bg-muted rounded-xl mb-5 text-xs text-foreground space-y-1 border border-border">
              <div className="font-semibold text-foreground">{logToDelete.description}</div>
              <div className="text-muted-foreground">{$ui("Actor:")}{logToDelete.actor_name}{" "}{$ui("&bull; BU:")}{" "}
                {logToDelete.branches?.name || (logToDelete.metadata?.business_unit as string) || $ui("General")}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setLogToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-foreground hover:bg-accent rounded-lg transition-colors cursor-pointer"
              >{$ui("Cancel")}</button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmSingleDelete}
                className="px-4 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <i className="ri-loader-4-line animate-spin" />{$ui("Deleting...")}</>
                ) : (
                  <>
                    <i className="ri-delete-bin-line" />{$ui("Delete Permanently")}</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
              <i className="ri-delete-bin-2-line text-2xl" />
            </div>
            <h3 className="text-lg font-bold text-foreground mb-1">{$ui("Delete")}{selectedCount}{" "}{$ui("Audit")}{" "}{selectedCount > 1 ? $ui("Entries") : $ui("Entry")}
            </h3>
            <p className="text-sm text-muted-foreground mb-5">{$ui("Are you sure you want to permanently delete the")}{" "}
              <span className="font-semibold text-foreground">{selectedCount}</span>{$ui("selected audit records? This action cannot be undone.")}</p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowBulkDeleteModal(false)}
                className="px-4 py-2 text-sm font-medium text-foreground hover:bg-accent rounded-lg transition-colors cursor-pointer"
              >{$ui("Cancel")}</button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmBulkDelete}
                className="px-4 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <i className="ri-loader-4-line animate-spin" />{$ui("Deleting...")}</>
                ) : (
                  <>
                    <i className="ri-delete-bin-line" />{$ui("Delete")}{selectedCount}{$ui("Selected")}</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
