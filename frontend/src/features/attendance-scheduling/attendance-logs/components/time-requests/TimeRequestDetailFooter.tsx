import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { TimeRequest } from "../../types";

interface TimeRequestDetailFooterProps {
  readonly request: TimeRequest;
  readonly onClose: () => void;
  readonly canApprove?: boolean;
  readonly isSuperAdmin?: boolean;
  readonly onApprove?: (r: TimeRequest) => void;
  readonly onRequestReject?: (r: TimeRequest) => void;
  readonly onRequestDelete?: (r: TimeRequest) => void;
}

/**
 * Show permitted actions and close the drawer before delegating a decision.
 */
export function TimeRequestDetailFooter({
  request: r,
  onClose,
  canApprove,
  isSuperAdmin,
  onApprove,
  onRequestReject,
  onRequestDelete,
}: Readonly<TimeRequestDetailFooterProps>) {
  const $ui = useAppUiText();
  return (
    <div className="p-4 border-t border-border bg-muted flex items-center justify-between gap-2">
      <div>
        {isSuperAdmin && onRequestDelete && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestDelete(r);
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <i className="ri-delete-bin-line" />
            <span>{$ui("Delete")}</span>
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-foreground bg-white hover:bg-accent border border-border transition-colors cursor-pointer shadow-2xs"
        >{$ui("Close")}</button>
        {canApprove && r.status === "pending" && (
          <>
            {onRequestReject && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestReject(r);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <i className="ri-close-line" />
                <span>{$ui("Reject")}</span>
              </button>
            )}
            {onApprove && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onApprove(r);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <i className="ri-check-line" />
                <span>{$ui("Approve")}</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
