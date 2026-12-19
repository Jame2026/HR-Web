import { useEffect, useRef, useState } from "react";
import { ApprovalFlowSummary } from "@/features/system-admin-audit/approval-flows/ApprovalFlowSummary";
import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";
import { formatYMDToDMY } from "../../hooks/attendanceDateRangeUtils";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";
import { RequestDetailHeader } from "../RequestDetailHeader";
import { RequestStatus } from "../RequestRecordCells";
import { overtimeActions } from "./overtimeActions";
import { OvertimeActionDialog, type OvertimeAction } from "./OvertimeActionDialog";
import type { OvertimeRecord } from "./OvertimeRecords";

interface Props {
  record: OvertimeRecord;
  onBack: () => void;
  onSaved: () => void;
}

const heading = "border-b border-border pb-3 text-xs font-bold uppercase tracking-wide text-[#0077b6] dark:text-sky-400";

function timestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(getUiLocale("en-GB"), {
    timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  }).format(date);
}

function Approvers({ record }: Readonly<{ record: OvertimeRecord }>) {
  const ui = useUiText();
  if (record.approval_instance_id) {
    return <ApprovalFlowSummary id={record.approval_instance_id} refreshKey={record.updated_at} />;
  }
  if (record.managed_by_global_approval) return <p>{ui("This request uses Global Approval.")}</p>;
  if (!record.approver) return <p className="py-2 text-muted-foreground">{ui("No approver assigned.")}</p>;
  return (
    <div className="border border-border">
      <div className="bg-[#5b9bd5] px-4 py-1.5 text-center font-medium text-white">{ui("Step 1")}</div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-[#5b9bd5] bg-muted/20 px-4 py-3">
        <span className="font-semibold">{getAttendanceEmployeeName(record.approver)}</span>
        {record.approved_at && <span className="text-muted-foreground">{timestamp(record.approved_at)}</span>}
        <RequestStatus status={record.status} />
      </div>
    </div>
  );
}

function OvertimeSummary({ record }: Readonly<{ record: OvertimeRecord }>) {
  const ui = useUiText();
  const fields = [
    ["No.", "1"],
    ["Date", formatYMDToDMY(record.from_date) + (record.to_date === record.from_date ? "" : " – " + formatYMDToDMY(record.to_date))],
    ["Overtime Type", ui(record.overtime_type)],
    ["Time In", record.time_in.slice(0, 5)],
    ["Time Out", record.time_out.slice(0, 5)],
    ["Break (minutes)", String(record.break_minutes ?? 0)],
    ["Hours", String(record.overtime_hours)],
  ] as const;

  return (
    <div className="overflow-x-auto border border-border">
      <table className="w-full min-w-[720px] text-left text-xs">
        <thead className="border-b border-border bg-muted/50 text-[11px] text-muted-foreground">
          <tr>{fields.map(([label]) => <th key={label} scope="col" className="px-3 py-2.5 font-semibold">{ui(label)}</th>)}</tr>
        </thead>
        <tbody><tr>{fields.map(([label, value]) => (
          <td key={label} className="px-3 py-4 font-medium tabular-nums">{value}</td>
        ))}</tr></tbody>
      </table>
    </div>
  );
}

function OvertimeMetadata({ record }: Readonly<{ record: OvertimeRecord }>) {
  const ui = useUiText();
  return (
    <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="text-muted-foreground">{ui("Requested on")}</dt><dd>{timestamp(record.created_at)}</dd>
      <dt className="text-muted-foreground">{ui("Requested by")}</dt><dd className="break-words font-medium">{record.creator_name || "—"}</dd>
      <dt className="text-muted-foreground">{ui("Reason")}</dt><dd className="whitespace-pre-wrap break-words">{record.reason}</dd>
      <dt className="text-muted-foreground">{ui("Remark")}</dt><dd className="whitespace-pre-wrap break-words">{record.remark || "—"}</dd>
      <dt className="text-muted-foreground">{ui("Status")}</dt><dd><RequestStatus status={record.status} /></dd>
      {record.void_reason && <>
        <dt className="text-muted-foreground">{ui("Reason for Voiding")}</dt>
        <dd className="whitespace-pre-wrap break-words">{record.void_reason}</dd>
      </>}
      {record.rejection_reason && <>
        <dt className="text-muted-foreground">{ui("Rejection Reason")}</dt>
        <dd className="whitespace-pre-wrap break-words">{record.rejection_reason}</dd>
      </>}
    </dl>
  );
}

export function OvertimeDetailView({ record, onBack, onSaved }: Readonly<Props>) {
  const ui = useUiText();
  const [action, setAction] = useState<OvertimeAction>();
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.scrollIntoView({ block: "start" }); }, []);
  return (
    <div ref={top} className="w-full space-y-3 p-3 pb-8 font-sans sm:p-4 lg:p-5">
      <RequestDetailHeader title="Overtime Request Detail" request={record} onBack={onBack} {...overtimeActions(record, setAction)} />
      <div className="space-y-7 rounded-xl border border-border bg-card p-4 text-xs text-foreground sm:p-6">
        <section aria-labelledby="overtime-info" className="space-y-4">
          <h2 id="overtime-info" className={heading}>{ui("Overtime Request Info")}</h2>
          <OvertimeSummary record={record} />
          <OvertimeMetadata record={record} />
        </section>
        <section aria-labelledby="overtime-approvers" className="space-y-4">
          <h2 id="overtime-approvers" className={heading}>{ui("Approvers Info")}</h2>
          <Approvers record={record} />
        </section>
        <section aria-labelledby="overtime-attachments" className="space-y-4">
          <h2 id="overtime-attachments" className={heading}>{ui("Attachment Info")}</h2>
          <div className="grid items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <span className="text-muted-foreground">{ui("Attachment")}</span>
            {record.attachment_url
              ? <AttachmentRow url={record.attachment_url} name={record.attachment_name} clickable />
              : <span className="text-muted-foreground">{ui("No attachments")}</span>}
          </div>
        </section>
      </div>
      {action && <OvertimeActionDialog record={record} action={action} close={() => setAction(undefined)} onSaved={onSaved} />}
    </div>
  );
}
