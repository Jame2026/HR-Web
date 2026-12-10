import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SIDEBAR_BREAKPOINT, SIDEBAR_WIDTH, useSidebar } from "@/components/layout/SidebarContext";
import { useScrollLock } from "@/hooks/useScrollLock";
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
  getLeaveTypeStats,
}: LeaveInspectModalProps) {
  const $ui = useAppUiText();
  const { collapsed } = useSidebar();
  const [isMobile, setIsMobile] = useState(window.innerWidth < SIDEBAR_BREAKPOINT);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < SIDEBAR_BREAKPOINT);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Lock background scroll while the detail is open (iOS-safe, nested-lock aware).
  useScrollLock(!!inspectRequest);

  const containerRef = useRef<HTMLDialogElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Accessibility: inert/aria-hidden background, focus move, restore focus on close.
  useEffect(() => {
    if (!inspectRequest) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const root = document.getElementById("root");
    if (root) {
      root.setAttribute("inert", "");
      root.setAttribute("aria-hidden", "true");
    }

    const raf = requestAnimationFrame(() => {
      containerRef.current?.focus({ preventScroll: true });
    });

    return () => {
      cancelAnimationFrame(raf);
      if (root) {
        root.removeAttribute("inert");
        root.removeAttribute("aria-hidden");
      }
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
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [inspectRequest, onClose]);

  if (!inspectRequest) return null;

  let leftOffset = 0;
  if (!isMobile) leftOffset = collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded;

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
    <dialog
      ref={containerRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-label={title}
      className="leave-detail-panel fixed top-[calc(3.5rem+env(safe-area-inset-top,0px))] bottom-0 left-0 right-0 z-30 m-0 h-auto w-auto max-w-none overflow-y-auto overscroll-contain border-0 bg-[#f3f5f7] px-3 pt-4 pb-[calc(var(--mobile-bottom-nav-height)+env(safe-area-inset-bottom,0px))] font-sans transition-[left] duration-300 ease-in-out motion-reduce:transition-none dark:bg-slate-950 sm:px-6 md:top-[calc(5rem+env(safe-area-inset-top,0px))] md:pt-6 md:pb-8 lg:px-8"
      style={{
        left: leftOffset,
        WebkitOverflowScrolling: "touch",
      }}
    >
      <div className="mx-auto max-w-[1600px] space-y-5">
        <div className="flex items-center justify-between gap-4">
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

        <LeaveDetailStatCards
          request={inspectRequest}
          getLeaveTypeStats={getLeaveTypeStats}
        />
        <LeaveDetailEmployeeInfo
          request={inspectRequest}
          actions={canAct ? (
            <div className="flex items-center gap-2">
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
            </div>
          ) : undefined}
        />
        <LeaveDetailTypeInfo request={inspectRequest} />
        <LeaveDetailApproversInfo request={inspectRequest} />
        <LeaveDetailAttachmentSection request={inspectRequest} />

      </div>
    </dialog>,
    document.body
  );
});