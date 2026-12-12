import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import type { MissionRecord } from "../types";
import type { OutsideWorkRecord } from "@/features/self-service";
import type { OutsideCheckoutContext } from '../services/outsideWorkService';
import { WorkingOutsideCheckInModal } from "./check-in-out/WorkingOutsideCheckInModal";
import { WorkingOutsideCheckOutModal } from "./check-in-out/WorkingOutsideCheckOutModal";

interface Props {
  activeRecord: OutsideWorkRecord | null;
  checkoutContext?: OutsideCheckoutContext | null; loading?: boolean;
  record?: MissionRecord | null;
  employeeName: string;
  employeeCode?: string | null;
  onRefresh: () => void | Promise<void>;
}

// Soft red surface for the actionable Check Out button; it falls back to a neutral outline when unavailable.
const CHECK_OUT_TONE = "border-destructive/30 bg-destructive/10 text-destructive shadow-none hover:bg-destructive/20 hover:text-destructive";

/**
 * Check In / Check Out controls for Working Outside.
 * These use the working-outside endpoints, which synchronize daily attendance on the backend.
 * Both actions stay visible at every breakpoint; the inapplicable one is disabled.
 */
export function WorkingOutsideCheckInActions({ activeRecord, record, employeeName, employeeCode, onRefresh, checkoutContext, loading = false }: Props) {
  const $ui = useAppUiText();
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkOutOpen, setCheckOutOpen] = useState(false);

  const showToast = (type: "success" | "error", message: string) =>
    toast(type === "error" ? $ui("Error") : $ui("Success"), message, type);

  // Which record the check-out applies to: the live session, else the given record if it is checked in.
  const checkOutRecord = activeRecord ?? (record && record.work_status === "checked_in" ? record : null);

  const canCheckOut = !!checkOutRecord || !!checkoutContext?.canCheckOut;
  const dayComplete = !!checkoutContext?.clockOut;
  // An outside checkout no longer needs a prior check-in, so "can check out" must not
  // disable Check In: both are offered until one of them is used.
  const hasCheckedIn = !!checkoutContext?.clockIn || !!checkOutRecord;
  // A filled button must mean clickable: primary blue only while Check In is enabled,
  // and the red surface only while Check Out is actually possible.
  const checkInEnabled = !loading && !dayComplete && !hasCheckedIn && !!employeeCode;
  const checkOutEnabled = !loading && canCheckOut;
  return (
    <>
      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:justify-end">
        <Button type="button" variant={checkInEnabled ? "default" : "outline"} onClick={() => setCheckInOpen(true)} disabled={!checkInEnabled}
          title={checkInEnabled ? undefined : checkOutRecord ? $ui("Check out of your current session before checking in again") : dayComplete ? $ui("You have already checked out today") : hasCheckedIn ? $ui("You have already checked in today") : !employeeCode ? $ui("Link your employee profile to check in") : undefined}>
          <AppIcon aria-hidden="true" className="ri-login-box-line size-4" />{$ui("Check In")}
        </Button>
        <Button type="button" variant="outline" className={checkOutEnabled ? CHECK_OUT_TONE : undefined} onClick={() => setCheckOutOpen(true)} disabled={!checkOutEnabled}
          title={!canCheckOut ? $ui(checkoutContext?.blockedReason || "Outside checkout is unavailable") : undefined}>
          <AppIcon aria-hidden="true" className="ri-logout-box-line size-4" />{$ui("Check Out")}
        </Button>
      </div>

      <WorkingOutsideCheckInModal
        isOpen={checkInOpen}
        employeeName={employeeName}
        employeeCode={employeeCode}
        onClose={() => setCheckInOpen(false)}
        onCheckedIn={onRefresh}
        showToast={showToast}
      />

      {canCheckOut && (
        <WorkingOutsideCheckOutModal
          isOpen={checkOutOpen}
          recordId={checkOutRecord?.id}
          employeeName={employeeName}
          checkoutContext={checkoutContext}
          reason={(checkOutRecord as any)?.title || (checkOutRecord as any)?.description || null}
          checkedInAt={checkOutRecord?.work_checked_in_at}
          onClose={() => setCheckOutOpen(false)}
          onCheckedOut={onRefresh}
          showToast={showToast}
        />
      )}
    </>
  );
}
