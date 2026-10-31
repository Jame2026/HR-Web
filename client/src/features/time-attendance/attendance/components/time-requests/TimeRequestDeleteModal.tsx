import { memo } from "react";
import type { TimeRequest } from "../../types";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";

interface TimeRequestDeleteModalProps {
  isOpen: boolean;
  request: TimeRequest | null;
  isActioning: boolean;
  onClose: () => void;
  onConfirm: (id: string) => void;
}

export const TimeRequestDeleteModal = memo(function TimeRequestDeleteModal({
  isOpen,
  request,
  isActioning,
  onClose,
  onConfirm,
}: TimeRequestDeleteModalProps) {
  if (!isOpen || !request) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-gray-100 dark:border-slate-800 max-w-sm w-full p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/30 text-rose-600 flex items-center justify-center shrink-0">
            <i className="ri-delete-bin-line text-lg" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 dark:text-slate-100 text-sm">Delete Time Request</h3>
            <p className="text-xs text-gray-500 dark:text-slate-400">This action cannot be undone.</p>
          </div>
        </div>
        <p className="text-xs text-gray-600 dark:text-slate-300">
          Are you sure you want to delete the time request for{" "}
          <strong className="text-gray-900 dark:text-slate-100">
            {getAttendanceEmployeeName(request.employees)}
          </strong>{" "}
          on {request.date}?
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl border border-gray-200 dark:border-slate-700 text-xs font-semibold text-gray-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isActioning}
            onClick={() => onConfirm(request.id)}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
          >
            {isActioning ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
});

