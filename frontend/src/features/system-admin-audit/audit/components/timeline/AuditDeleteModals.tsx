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
  return (
    <>
      {/* Single Item Delete Confirmation Modal */}
      {logToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
              <i className="ri-delete-bin-line text-2xl" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1">Delete Audit Entry</h3>
            <p className="text-sm text-gray-500 mb-4">
              Are you sure you want to delete this audit record? This action will permanently remove it from the audit log.
            </p>

            <div className="p-3 bg-gray-50 rounded-xl mb-5 text-xs text-gray-700 space-y-1 border border-gray-100">
              <div className="font-semibold text-gray-900">{logToDelete.description}</div>
              <div className="text-gray-400">
                Actor: {logToDelete.actor_name} &bull; BU:{" "}
                {logToDelete.branches?.name || (logToDelete.metadata?.business_unit as string) || "General"}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setLogToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmSingleDelete}
                className="px-4 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <i className="ri-loader-4-line animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <i className="ri-delete-bin-line" />
                    Delete Permanently
                  </>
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
            <h3 className="text-lg font-bold text-gray-900 mb-1">
              Delete {selectedCount} Audit {selectedCount > 1 ? "Entries" : "Entry"}
            </h3>
            <p className="text-sm text-gray-500 mb-5">
              Are you sure you want to permanently delete the{" "}
              <span className="font-semibold text-gray-900">{selectedCount}</span> selected audit records? This action
              cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowBulkDeleteModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmBulkDelete}
                className="px-4 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <i className="ri-loader-4-line animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <i className="ri-delete-bin-line" />
                    Delete {selectedCount} Selected
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
