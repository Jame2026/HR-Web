import { approvalDecisionRows } from "@/shared/lib/approvalExport";
import { Fragment, useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { ApprovalFlowSummary } from "@/features/system-admin-audit/approval-flows/ApprovalFlowSummary";
import { getUiLocale } from "@/i18n/locale";
import type { TimeRequest } from "../../types";
import { formatDMY } from "../../exports";
import { parseTimeToMinutes } from "../../constants";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";
import { fetchTimeRequestSchedule } from "../../services/timeRequestService";
import { TimeRequestDetailAttachment } from "./TimeRequestDetailAttachment";
import { getShiftDetailsForDate, originalPunchLabel, type TimeRequestSchedule } from "./timeRequestViewUtils";

const headingClass = "border-b border-border pb-3 text-xs font-bold uppercase tracking-wide text-[#0077b6] dark:text-sky-400";
const statusColors = {
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  approved: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  record: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  rejected: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  voided: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
};
const statusLabels = { pending: "Pending", approved: "Approved", record: "Recorded", rejected: "Rejected", voided: "Voided", cancelled: "Cancelled" };

/** Coloured status label for the request. */
function DetailStatus({ status }: { status: TimeRequest["status"] }) {
  const $ui = useUiText();
  return <span className={`inline-flex px-2 py-0.5 text-[11px] font-medium ${statusColors[status] || statusColors.pending}`}>{$ui(statusLabels[status] || "Pending")}</span>;
}

/** "HH:mm" as 12-hour time, or N/A. */
function clock(value?: string | null) {
  const minute = parseTimeToMinutes(value);
  if (minute === null) return "N/A";
  const hour = Math.floor(minute / 60);
  return `${hour % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

/** Date and time in Cambodia time, or a dash. */
function timestamp(value?: string | null) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "—";
  return new Intl.DateTimeFormat(getUiLocale("en-GB"), { timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }).format(new Date(value));
}

/** Remarks split into Clock In / Clock Out lines. */
function DetailRemarks({ value }: { value?: string | null }) {
  const $ui = useUiText();
  const lines = value?.trim().replace(/^\(([\s\S]*)\)$/, "$1").replace(/\s*(Clock Out:)/gi, "\n$1").split("\n").filter(Boolean) || [];
  if (!lines.length) return <span className="text-muted-foreground">—</span>;
  return <div className="space-y-1.5">{lines.map((line, index) => {
    const match = /^(Clock In|Clock Out):\s*(.*)$/i.exec(line);
    return match ? <div key={index} className="grid grid-cols-[4.5rem_auto_minmax(0,1fr)] gap-x-1.5"><span className="text-muted-foreground">{$ui(match[1])}</span><span>:</span><span className="break-words">{match[2]}</span></div> : <p key={index} className="whitespace-pre-wrap break-words">{line}</p>;
  })}</div>;
}

/** Read-only request detail sections, below the existing employee profile. */
export function TimeRequestDetailSections({ request: r, onRequestUpdated }: { request: TimeRequest; onRequestUpdated?: (request: TimeRequest) => void }) {
  const $ui = useUiText();
  const [scheduleResult, setScheduleResult] = useState<{ key: string; schedule: TimeRequestSchedule | null } | null>(null);
  const key = `${r.employee_id}:${r.date.slice(0, 10)}`;
  const schedule = scheduleResult?.key === key ? scheduleResult.schedule : null;
  const loading = scheduleResult?.key !== key;
  useEffect(() => {
    let active = true;
    fetchTimeRequestSchedule(r.employee_id, r.date.slice(0, 10))
      .then((value) => { if (active) setScheduleResult({ key, schedule: value }); })
      .catch(() => { if (active) setScheduleResult({ key, schedule: null }); });
    return () => { active = false; };
  }, [key, r.employee_id, r.date]);
  const { dmy, day } = formatDMY(r.date.slice(0, 10));
  const shift = getShiftDetailsForDate(r.date, schedule);
  const approver = r.approvers;
  const approverName = approver ? getAttendanceEmployeeName(approver) : "";
  const decisions = approvalDecisionRows(r.export_approvals);
  // Older requests may only have a final actor. Never assign the final action to a list of names.
  if (!decisions.length && (r.status === "approved" || r.status === "rejected")) {
    const names = r.approval_approver_names;
    const name = r.approved_by_name || (names?.length === 1 ? names[0] : approverName);
    if (name) decisions.push({ role: "", name, status: statusLabels[r.status], actionAt: r.approved_at ?? undefined, requestedAt: r.created_at });
  }

  return <div className="space-y-7 rounded-xl border border-border bg-card p-4 text-xs text-foreground sm:p-6">
    <section aria-labelledby="detail-time-heading" className="space-y-4">
      <h2 id="detail-time-heading" className={headingClass}>{$ui("Time Request Info")}</h2>
      <div className="overflow-x-auto border border-border">
        <table className="w-full min-w-[820px] table-fixed text-left text-xs">
          <colgroup><col className="w-12" /><col className="w-36" /><col /><col /><col /><col /></colgroup>
          <thead className="border-b border-border bg-muted/50 text-[11px] text-muted-foreground"><tr>{["No.", "Date", "Schedules", "Original Clock In-Out", "New Clock In-Out", "Remark"].map(label => <th key={label} className="px-3 py-2.5 font-semibold">{$ui(label)}</th>)}</tr></thead>
          <tbody><tr className="align-top">
            <td className="px-3 py-4 text-muted-foreground">1</td>
            <td className="px-3 py-4"><span className="font-semibold">{dmy}</span><span className="ml-1.5 bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">{day}</span></td>
            <td className="space-y-2 px-3 py-4">{loading ? <span role="status" className="text-muted-foreground">{$ui("Loading schedule...")}</span> : schedule ? <><p>{schedule.isOff ? $ui("Day Off") : `${schedule.startTime} – ${schedule.endTime}`}</p>{!schedule.isOff && <span className="inline-flex border border-border bg-white px-1.5 py-0.5 text-[10px] text-slate-600">{shift.hours.toFixed(2)} {$ui("Hours")}</span>}</> : <span className="text-muted-foreground">{$ui("Schedule unavailable")}</span>}</td>
            <td className="px-3 py-4 text-muted-foreground">{originalPunchLabel(r)}</td>
            <td className="space-y-1 px-3 py-4"><p className="whitespace-nowrap text-emerald-700 dark:text-emerald-400">{clock(r.requested_time_in)} – {clock(r.requested_time_out)}</p>{r.work_locations?.name && <p className="text-[11px] text-muted-foreground">{r.work_locations.name}</p>}</td>
            <td className="px-3 py-4"><DetailRemarks value={r.reason} /></td>
          </tr></tbody>
        </table>
      </div>
      <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
        <dt className="text-muted-foreground">{$ui("Requested on")}</dt><dd>{timestamp(r.created_at)}</dd>
        <dt className="text-muted-foreground">{$ui("Requested by")}</dt><dd className="font-medium">{r.creator_name || r.requester_name || "—"}</dd>
        <dt className="text-muted-foreground">{$ui("Remark")}</dt><dd><DetailRemarks value={r.remark} /></dd>
        <dt className="text-muted-foreground">{$ui("Status")}</dt><dd><DetailStatus status={r.status} /></dd>
        {r.status !== "record" && decisions.map(({ role, name, status, actionAt }, index) => (
          <Fragment key={`${role}-${index}`}>
            <dt className="text-muted-foreground">{$ui(status === "Rejected" ? "Rejected by" : "Approved by")}</dt>
            <dd>
              {name}{role && <span className="ml-1 text-muted-foreground">({$ui(role)})</span>}
              {actionAt && <span className="ml-2 text-muted-foreground">· {timestamp(actionAt)}</span>}
            </dd>
          </Fragment>
        ))}
      </dl>
    </section>

    <section aria-labelledby="detail-approvers-heading" className="space-y-4">
      <h2 id="detail-approvers-heading" className={headingClass}>{$ui("Approvers Info")}</h2>
      {r.approval_instance_id ? (r.can_view_approval === false
        ? <p className="py-2 text-muted-foreground">{$ui("This request uses Global Approval.")}</p>
        : <ApprovalFlowSummary id={r.approval_instance_id} refreshKey={`${r.status}:${r.updated_at ?? ""}`} />) : approver ? <div className="border border-border">
        <div className="bg-[#5b9bd5] px-4 py-1.5 text-center text-xs font-medium text-white">{$ui("Step 1")}</div>
        <div className="flex items-center justify-between gap-4 border-l-2 border-l-[#5b9bd5] bg-muted/20 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3"><div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted">{approver.avatar_url ? <img src={approver.avatar_url} alt="" className="size-full object-cover" /> : <span className="text-primary">{approverName.charAt(0)}</span>}</div><div className="min-w-0"><p className="font-semibold">{approverName}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{approver.position || approver.role || $ui("Approver")}</p></div></div>
          <DetailStatus status={r.status} />
        </div>
      </div> : <p className="py-2 text-muted-foreground">{$ui(r.status === "record" ? "Recorded directly without approval." : "No approver assigned.")}</p>}
    </section>

    <section aria-labelledby="detail-attachment-heading" className="space-y-4">
      <h2 id="detail-attachment-heading" className={headingClass}>{$ui("Attachment Info")}</h2>
      <div className="grid items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]"><p className="text-muted-foreground">{$ui("Attachment")}</p><TimeRequestDetailAttachment key={r.id} request={r} onSaved={onRequestUpdated} /></div>
    </section>


  </div>;
}
