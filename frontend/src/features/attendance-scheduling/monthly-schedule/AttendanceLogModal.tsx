import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { createPortal } from "react-dom";
import type { ContextMenuTarget } from "./ScheduleMatrixContextMenu";
import { getShiftPillStyle } from "./shiftCodeStyles";

interface AttendanceLogModalProps {
  target: ContextMenuTarget | null;
  onClose: () => void;
  onOpenTimeLog?: (empId: string, date: string) => void;
}

export const AttendanceLogModal = memo(function AttendanceLogModal({
  target,
  onClose,
  onOpenTimeLog,
}: AttendanceLogModalProps) {
  const $ui = useAppUiText();
  if (!target || typeof document === "undefined") return null;

  const pill = getShiftPillStyle(target.currentCode, false);
  const hasClockIn = Boolean(target.clockIn);

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-5 shadow-2xl border border-border max-w-sm w-full space-y-4 animate-in zoom-in-95 duration-100">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div>
            <h4 className="text-sm font-bold text-foreground">{$ui("Attendance Log Details")}</h4>
            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              <span className="text-xs font-semibold text-foreground">{target.empName}</span>
              {target.employeeCode && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-primary/10 text-primary border border-primary/20 shrink-0">
                  <i className="ri-fingerprint-line text-[10px]" />
                  {target.employeeCode}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">{target.dateString}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-base cursor-pointer"
          >
            <i className="ri-close-line" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between p-3 bg-muted rounded-xl border border-border">
            <span className="text-muted-foreground font-medium">{$ui("Scheduled Shift:")}</span>
            <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold ${pill.bg} ${pill.text}`}>
              {target.currentCode}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 bg-muted rounded-xl border border-border space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-bold">{$ui("Clock In")}</span>
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <i className="ri-login-box-line text-emerald-600" />
                {target.clockIn || <span className="text-muted-foreground font-normal">{$ui("No Clock In")}</span>}
              </div>
            </div>

            <div className="p-3 bg-muted rounded-xl border border-border space-y-1">
              <span className="text-[10px] text-muted-foreground uppercase font-bold">{$ui("Clock Out")}</span>
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <i className="ri-logout-box-line text-rose-600" />
                {target.clockOut || <span className="text-muted-foreground font-normal">{$ui("No Clock Out")}</span>}
              </div>
            </div>
          </div>

          <div className="p-3 bg-muted rounded-xl border border-border flex items-center justify-between">
            <span className="text-muted-foreground font-medium">{$ui("Status:")}</span>
            <span className="font-bold capitalize text-foreground">
              {target.status?.replace("_", " ") || $ui("No Record")}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-border">
          {!hasClockIn && onOpenTimeLog ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTimeLog(target.empId, target.dateString);
              }}
              className="px-3 py-1.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-lg cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <i className="ri-add-line" />
              <span>{$ui("Log Manual Entry")}</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-accent rounded-lg cursor-pointer"
          >{$ui("Close")}</button>
        </div>
      </div>
    </div>,
    document.body
  );
});
