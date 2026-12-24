import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { LeaveRequest, LeaveTypeBalanceStats } from "../../types";
import { canUserActOnRequest } from "../../utils/leaveApprovalChain";
import { LeaveDetailStatCards } from "../detail/LeaveDetailStatCards";
import { LeaveDetailEmployeeInfo } from "../detail/LeaveDetailEmployeeInfo";
import { LeaveDetailTypeInfo } from "../detail/LeaveDetailTypeInfo";
import { LeaveDetailApproversInfo } from "../detail/LeaveDetailApproversInfo";
import { LeaveDetailAttachmentSection } from "../detail/LeaveDetailAttachmentSection";

interface LeaveInspectModalProps {
  inspectRequest: LeaveRequest | null;
  onClose: () => void;
  myEmployeeId?: string;
  myDepartment?: string;
  actorRole?: string;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  hasRoleApprovalAccess?: boolean;
  hasManagerEndorseAccess?: boolean;
  hasBuAdminEndorseAccess?: boolean;
  isHrReviewer?: boolean;
  onOpenApprovalModal: (req: LeaveRequest, action: "approved" | "rejected") => void;
  onOpenCancelModal: (req: LeaveRequest) => void;
  getLeaveTypeStats?: (empId: string, type: string) => LeaveTypeBalanceStats;
}

export const LeaveInspectModal = memo(function LeaveInspectModal({
  inspectRequest,
  onClose,
  myEmployeeId,
  myDepartment,
  actorRole,
  isSuperAdmin,
  isBranchAdmin,
  hasRoleApprovalAccess,
  hasManagerEndorseAccess,
  hasBuAdminEndorseAccess,
  isHrReviewer,
  onOpenApprovalModal,
  onOpenCancelModal,
  getLeaveTypeStats,
}: LeaveInspectModalProps) {
  const $ui = useAppUiText();

  // Freeze the page behind and hide the mobile dock/drawer tab while the detail owns the screen.
  useEffect(() => {
    if (!inspectRequest) return;
    const root = document.documentElement;
    root.classList.add("leave-detail-open");
    return () => root.classList.remove("leave-detail-open");
  }, [inspectRequest]);

  const containerRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Accessibility: inert/aria-hidden background, focus move, restore focus on close.
  useEffect(() => {
    if (!inspectRequest) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const page = document.getElementById("main-content");
    page?.setAttribute("inert", "");

    const raf = requestAnimationFrame(() => {
      containerRef.current?.focus({ preventScroll: true });
    });

    return () => {
      cancelAnimationFrame(raf);
      page?.removeAttribute("inert");
      if (previousFocusRef.current) {
        try {
          previousFocusRef.current.focus({ preventScroll: true });
        } catch {
          // ignore focus restoration failures
        }
      }
    };
  }, [inspectRequest]);

  // Close on Escape.
  useEffect(() => {
    if (!inspectRequest) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as Node;
      const fromDetail = target === document.body || containerRef.current?.contains(target);
      if (event.key === "Escape" && !event.defaultPrevented && fromDetail) {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [inspectRequest, onClose]);

  if (!inspectRequest) return null;

  const { canAct, actionLabel } = canUserActOnRequest({
    request: inspectRequest,
    myEmployeeId,
    myDepartment,
    actorRole,
    isSuperAdmin,
    isBranchAdmin,
    hasRoleApprovalAccess,
    hasManagerEndorseAccess,
    hasBuAdminEndorseAccess,
    isHrReviewer,
  });

  const title = $ui("View Leave Detail");

  return createPortal(
    <div
      ref={containerRef}
      tabIndex={-1}
      role="dialog"
      aria-label={title}
      className="request-form-panel fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-background font-sans outline-none md:left-[var(--sidebar-width,280px)] sidebar-aware-panel"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      <div className="sticky top-0 z-10 border-b border-slate-200/70 bg-background/95 px-3 pb-3 pt-4 backdrop-blur-sm sm:px-6 md:px-8 md:pt-6 dark:border-slate-800/70">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
          <h1 className="truncate text-base font-medium text-slate-600 dark:text-slate-200 sm:text-lg">
            {title}
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[4px] border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 shadow-2xs transition-colors hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <i className="ri-arrow-left-line text-sm" />
              <span>{$ui("Back")}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="px-3 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] pt-3 sm:px-6 md:px-8 md:pb-8">
        <div className="mx-auto max-w-[1600px] space-y-3">
          <LeaveDetailStatCards
            request={inspectRequest}
            getLeaveTypeStats={getLeaveTypeStats}
          />
          <LeaveDetailEmployeeInfo
            request={inspectRequest}
            actions={canAct ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenApprovalModal(inspectRequest, "approved");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#5b9bd5] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#4a89c4]"
                >
                  <i className="ri-checkbox-circle-line text-sm" />
                  <span>{actionLabel || $ui("Approve")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenApprovalModal(inspectRequest, "rejected");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#ef5b67] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#df4a56]"
                >
                  <i className="ri-close-circle-line text-sm" />
                  <span>{$ui("Reject")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCancelModal(inspectRequest);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted"
                >
                  <i className="ri-file-forbid-line text-sm" />
                  <span>{$ui("Void")}</span>
                </button>
              </div>
            ) : undefined}
          />
          <LeaveDetailTypeInfo request={inspectRequest} />
          <LeaveDetailApproversInfo request={inspectRequest} />
          <LeaveDetailAttachmentSection request={inspectRequest} />
        </div>
      </div>
    </div>,
    document.body
  );
});