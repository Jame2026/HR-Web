import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import { toast } from "@/components/Toast";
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
}

/**
 * Check In / Check Out controls for Working Outside.
 * These call only the working-outside endpoints — normal attendance is untouched.
 */
export function WorkingOutsideCheckInActions({ activeRecord, record, employeeName, employeeCode, onRefresh }: Props) {
  const $ui = useAppUiText();
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkOutOpen, setCheckOutOpen] = useState(false);

  const showToast = (type: "success" | "error", message: string) =>
    toast(type === "error" ? $ui("Error") : $ui("Success"), message, type);

  // Which record the check-out applies to: the live session, else the given record if it is checked in.
  const checkOutRecord = activeRecord ?? (record && record.work_status === "checked_in" ? record : null);

  return (
    <>
      {checkOutRecord ? (
        <button
          type="button"
          onClick={() => setCheckOutOpen(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <i className="ri-logout-box-line text-sm" />
          {$ui("Check Out")}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setCheckInOpen(true)}
          disabled={!employeeCode}
          title={employeeCode ? undefined : $ui("Link your employee profile to check in")}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <i className="ri-login-box-line text-sm" />
          {$ui("Check In")}
        </button>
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
