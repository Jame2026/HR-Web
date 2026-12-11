import { useUiText as useAppUiText } from "@/hooks/useUiText";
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

/**
 * Confirm request deletion and disable confirmation while it is running.
 */
export const TimeRequestDeleteModal = memo(function TimeRequestDeleteModal({
  isOpen,
  request,
  isActioning,
  onClose,
  onConfirm,
}: TimeRequestDeleteModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !request) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-border max-w-sm w-full p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/30 text-rose-600 flex items-center justify-center shrink-0">
            <i className="ri-delete-bin-line text-lg" />
          </div>
          <div>
            <h3 className="font-bold text-foreground text-sm">{$ui("Delete Time Request")}</h3>
            <p className="text-xs text-muted-foreground">{$ui("This action cannot be undone.")}</p>
          </div>
        </div>
        <p className="text-xs text-foreground">{$ui("Are you sure you want to delete the time request for")}{" "}
          <strong className="text-foreground">
            {$ui(getAttendanceEmployeeName(request.employees))}
          </strong>{" "}{$ui("on")}{request.date}?
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-accent cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="button"
            disabled={isActioning}
            onClick={() => onConfirm(request.id)}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
          >
            {isActioning ? $ui("Deleting...") : $ui("Delete")}
          </button>
        </div>
      </div>
    </div>
  );
});

