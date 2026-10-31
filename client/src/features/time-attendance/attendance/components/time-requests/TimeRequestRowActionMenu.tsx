import { memo, useState, useRef, useEffect } from "react";
import type { TimeRequest } from "../../types";

interface TimeRequestRowActionMenuProps {
  request: TimeRequest;
  canApprove: boolean;
  isSuperAdmin?: boolean;
  isActioning: boolean;
  onApprove: (r: TimeRequest) => void;
  onRequestReject: (r: TimeRequest) => void;
  onDelete?: (r: TimeRequest) => void;
  onViewDetails?: (r: TimeRequest) => void;
}

export const TimeRequestRowActionMenu = memo(function TimeRequestRowActionMenu({
  request: r,
  canApprove,
  isSuperAdmin,
  isActioning,
  onApprove,
  onRequestReject,
  onDelete,
  onViewDetails,
}: TimeRequestRowActionMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div className="relative inline-block text-left" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 border border-sky-400 hover:border-sky-500 bg-white dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-slate-700 text-sky-500 rounded text-[11px] font-medium shadow-2xs transition-colors cursor-pointer"
        title="Actions"
      >
        <i className="ri-settings-3-line text-xs" />
        <i className={`ri-arrow-down-s-line text-[10px] transition-transform duration-100 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-40 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-gray-100 dark:border-slate-700 py-1 z-50 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onViewDetails?.(r);
            }}
            className="w-full px-2.5 py-1.5 text-left text-gray-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer font-medium"
          >
            <i className="ri-eye-line text-sky-600 text-xs" />
            <span>View Details</span>
          </button>

          {r.status === "pending" && canApprove && (
            <>
              <button
                type="button"
                disabled={isActioning}
                onClick={() => {
                  setOpen(false);
                  onApprove(r);
                }}
                className="w-full px-2.5 py-1.5 text-left text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2 cursor-pointer font-semibold disabled:opacity-50"
              >
                <i className="ri-check-line text-emerald-600 text-xs" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                disabled={isActioning}
                onClick={() => {
                  setOpen(false);
                  onRequestReject(r);
                }}
                className="w-full px-2.5 py-1.5 text-left text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer font-semibold disabled:opacity-50"
              >
                <i className="ri-close-line text-rose-600 text-xs" />
                <span>Reject</span>
              </button>
            </>
          )}

          {isSuperAdmin && (
            <button
              type="button"
              disabled={isActioning}
              onClick={() => {
                setOpen(false);
                onDelete?.(r);
              }}
              className="w-full px-2.5 py-1.5 text-left text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer font-medium disabled:opacity-50 border-t border-gray-100 dark:border-slate-700/60"
            >
              <i className="ri-delete-bin-line text-rose-500 text-xs" />
              <span>Delete</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
});
