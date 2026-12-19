import { useRef, useState, type SubmitEvent } from "react";
import { approvalApi } from "@/features/system-admin-audit/approval-flows/api";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { api } from "@/shared/lib/apiClient";
import { formatYMDToDMY } from "../../hooks/attendanceDateRangeUtils";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";
import type { OvertimeRecord } from "./OvertimeRecords";

const labels = { approve: "Approve", reject: "Reject", delete: "Delete", void: "Void" } as const;
const reasonLabels = { approve: "Reason for Approval", reject: "Reason for Rejection", void: "Reason for Voiding" };
export type OvertimeAction = keyof typeof labels;

interface Props {
  record: OvertimeRecord;
  action: OvertimeAction;
  close: () => void;
  onSaved: () => void;
}

async function applyAction(record: OvertimeRecord, action: OvertimeAction, reason: string) {
  const path = `/attendance/overtime/${encodeURIComponent(record.id)}`;
  if (action === "delete") {
    return api.delete(path);
  }
  if (action === "void") {
    return api.post(`${path}/void`, { remark: reason, version: record.approval_decision_version });
  }
  if (record.approval_instance_id && record.approval_decision_version !== undefined) {
    return approvalApi.submitDecision(record.approval_instance_id, action, reason, record.approval_decision_version);
  }
  const body = action === "approve" ? { status: "approved" } : { status: "rejected", rejection_reason: reason };
  return api.post(`${path}/status`, body);
}

export function OvertimeActionDialog({ record, action, close, onSaved }: Readonly<Props>) {
  const ui = useUiText();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const needsReason = action === "void" || action === "reject" || (action === "approve" && Boolean(record.approval_instance_id));
  const disabled = saving || (needsReason && !reason.trim());

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || disabled) return;
    busy.current = true;
    setSaving(true);
    setError("");
    applyAction(record, action, reason.trim()).then(onSaved).catch((cause: unknown) => {
      busy.current = false;
      setSaving(false);
      setError(cause instanceof Error ? cause.message : ui("An unexpected error occurred."));
    });
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy.current) close(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-lg">
        <DialogTitle>{ui(labels[action])} · {ui("Overtime")}</DialogTitle>
        <DialogDescription>
          {getAttendanceEmployeeName(record.employees)} · {formatYMDToDMY(record.from_date)} · {ui(record.overtime_type)}
        </DialogDescription>
        <form onSubmit={submit} className="space-y-4 text-sm">
          <p className="max-h-32 overflow-auto break-words">{record.reason}</p>
          {action === "delete" && <p>{ui("Delete this overtime request?")}</p>}
          {action === "void" && <p>{ui("Void the pending request for {{name}}? It will appear as Voided in the list.", {
            name: getAttendanceEmployeeName(record.employees),
          })}</p>}
          {needsReason && (
            <label className="block space-y-1.5">
              <span>{ui(reasonLabels[action])} *</span>
              <textarea required rows={3} maxLength={2000} disabled={saving} value={reason}
                onChange={event => setReason(event.target.value)}
                className="block w-full rounded-md border border-input bg-card px-3 py-2" />
            </label>
          )}
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" disabled={saving} onClick={close}>{ui("Cancel")}</Button>
            <Button type="submit" disabled={disabled} variant={action === "approve" ? "default" : "destructive"}>
              {saving ? ui("Saving...") : ui(labels[action])}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
