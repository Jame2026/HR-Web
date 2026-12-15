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
  employeeId?: string | null;
  onRefresh: () => void | Promise<void>;
}

// Soft red surface for the actionable Check Out button; it falls back to a neutral outline when unavailable.
const CHECK_OUT_TONE = "border-destructive/30 bg-destructive/10 text-destructive shadow-none hover:bg-destructive/20 hover:text-destructive";

/**
 * Check In / Check Out controls for Working Outside.
 */
function getCheckInDisabledReason(opts: {
  checkInEnabled: boolean;
  hasActiveSession: boolean;
  dayComplete: boolean;
  hasCheckedIn: boolean;
  hasEmployeeIdentity: boolean;
}): string | undefined {
  if (opts.checkInEnabled) return undefined;
  if (opts.hasActiveSession) return "Check out of your current session before checking in again";
  if (opts.dayComplete) return "You have already checked out today";
  if (opts.hasCheckedIn) return "You have already checked in today";
  if (!opts.hasEmployeeIdentity) return "Link your employee profile to check in";
  return undefined;
}

export function WorkingOutsideCheckInActions({ activeRecord, record, employeeName, employeeCode, employeeId, onRefresh, checkoutContext, loading = false }: Readonly<Props>) {
  const $ui = useAppUiText();
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkOutOpen, setCheckOutOpen] = useState(false);

  const showToast = (type: "success" | "error", message: string) =>
    toast(type === "error" ? $ui("Error") : $ui("Success"), message, type);

  const checkOutRecord = activeRecord ?? (record && record.work_status === "checked_in" ? record : null);

  const canCheckOut = !!checkOutRecord || !!checkoutContext?.canCheckOut;
  const dayComplete = !!checkoutContext?.clockOut;
  const hasCheckedIn = !!checkoutContext?.clockIn || !!checkOutRecord;
  const hasEmployeeIdentity = Boolean(employeeCode || employeeId);
  const checkInEnabled = !loading && !dayComplete && !hasCheckedIn && hasEmployeeIdentity;
  const checkOutEnabled = !loading && canCheckOut;
  const checkInDisabledReason = getCheckInDisabledReason({
    checkInEnabled,
    hasActiveSession: Boolean(checkOutRecord),
    dayComplete,
    hasCheckedIn,
    hasEmployeeIdentity,
  });
  return (
    <>
      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:justify-end">
        <Button type="button" variant={checkInEnabled ? "default" : "outline"} onClick={() => setCheckInOpen(true)} disabled={!checkInEnabled}
          title={checkInDisabledReason ? $ui(checkInDisabledReason) : undefined}>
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
        employeeId={employeeId}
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
