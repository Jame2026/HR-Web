import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import type { MissionRecord } from "../types";
import type { OutsideWorkRecord } from "@/features/self-service";
import { WorkingOutsideCheckInModal } from "./check-in-out/WorkingOutsideCheckInModal";
import { WorkingOutsideCheckOutModal } from "./check-in-out/WorkingOutsideCheckOutModal";

interface Props {
  activeRecord: OutsideWorkRecord | null;
  record?: MissionRecord | null;
  employeeName: string;
  employeeCode?: string | null;
  onRefresh: () => void | Promise<void>;
  separateMobileButtons?: boolean;
}

/**
 * Check In / Check Out controls for Working Outside.
 * These use the working-outside endpoints, which synchronize daily attendance on the backend.
 */
export function WorkingOutsideCheckInActions({ activeRecord, record, employeeName, employeeCode, onRefresh, separateMobileButtons = false }: Props) {
  const $ui = useAppUiText();
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkOutOpen, setCheckOutOpen] = useState(false);

  const showToast = (type: "success" | "error", message: string) =>
    toast(type === "error" ? $ui("Error") : $ui("Success"), message, type);

  // Which record the check-out applies to: the live session, else the given record if it is checked in.
  const checkOutRecord = activeRecord ?? (record && record.work_status === "checked_in" ? record : null);

  return (
    <>
      {separateMobileButtons && (
        <div className="grid w-full grid-cols-2 gap-2 sm:hidden">
          <Button type="button" onClick={() => setCheckInOpen(true)} disabled={!!checkOutRecord || !employeeCode}
            title={checkOutRecord ? $ui("Check out of your current session before checking in again") : !employeeCode ? $ui("Link your employee profile to check in") : undefined}>
            <AppIcon aria-hidden="true" className="ri-login-box-line size-4" />{$ui("Check In")}
          </Button>
          <Button type="button" variant="outline" onClick={() => setCheckOutOpen(true)} disabled={!checkOutRecord}
            title={!checkOutRecord ? $ui("Check in before checking out") : undefined}>
            <AppIcon aria-hidden="true" className="ri-logout-box-line size-4" />{$ui("Check Out")}
          </Button>
        </div>
      )}
      {checkOutRecord ? (
        <Button
          type="button"
          className={separateMobileButtons ? "max-sm:hidden" : undefined}
          onClick={() => setCheckOutOpen(true)}
        >
          <AppIcon className="ri-logout-box-line size-4" />
          {$ui("Check Out")}
        </Button>
      ) : (
        <Button
          type="button"
          className={separateMobileButtons ? "max-sm:hidden" : undefined}
          onClick={() => setCheckInOpen(true)}
          disabled={!employeeCode}
          title={employeeCode ? undefined : $ui("Link your employee profile to check in")}
        >
          <AppIcon className="ri-login-box-line size-4" />
          {$ui("Check In")}
        </Button>
      )}

      <WorkingOutsideCheckInModal
        isOpen={checkInOpen}
        employeeName={employeeName}
        employeeCode={employeeCode}
        onClose={() => setCheckInOpen(false)}
        onCheckedIn={onRefresh}
        showToast={showToast}
      />

      {checkOutRecord && (
        <WorkingOutsideCheckOutModal
          isOpen={checkOutOpen}
          recordId={checkOutRecord.id}
          reason={(checkOutRecord as any).title || (checkOutRecord as any).description || null}
          checkedInAt={checkOutRecord.work_checked_in_at}
          onClose={() => setCheckOutOpen(false)}
          onCheckedOut={onRefresh}
          showToast={showToast}
        />
      )}
    </>
  );
}
