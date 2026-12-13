import { useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
import type { TimeRequest } from "../../types";
import { formatDMY } from "../../exports";
import { parseTimeToMinutes } from "../../constants";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";
import { fetchTimeRequestSchedule } from "../../services/timeRequestService";
import { TimeRequestDetailAttachment } from "./TimeRequestDetailAttachment";
import { getShiftDetailsForDate, type TimeRequestSchedule } from "./timeRequestViewUtils";

const headingClass = "border-b border-border pb-3 text-xs font-bold uppercase tracking-wide text-[#0077b6] dark:text-sky-400";
const statusColors = {
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  approved: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  record: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  rejected: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  cancelled: "bg-muted text-muted-foreground",
};
const statusLabels = { pending: "Pending", approved: "Approved", record: "Record", rejected: "Rejected", cancelled: "Cancelled" };

function DetailStatus({ status }: { status: TimeRequest["status"] }) {
  const $ui = useUiText();
  return <span className={`inline-flex px-2 py-0.5 text-[11px] font-medium ${statusColors[status] || statusColors.pending}`}>{$ui(statusLabels[status] || "Pending")}</span>;
}

function clock(value?: string | null) {
  const minute = parseTimeToMinutes(value);
  if (minute === null) return "N/A";
  const hour = Math.floor(minute / 60);
  return `${hour % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function timestamp(value?: string | null) {
  if (!value || Number.isNaN(new Date(value).getTime())) return "—";
  return new Intl.DateTimeFormat(getUiLocale("en-GB"), { timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }).format(new Date(value));
}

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
export function TimeRequestDetailSections({ request: r, onRequestUpdated, reviewerNames }: { request: TimeRequest; reviewerNames?: string[]; onRequestUpdated?: (request: TimeRequest) => void }) {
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
  const approvedName = r.approved_by_name || (r.status === "approved" || r.status === "rejected" ? approverName : "");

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
            <td className="px-3 py-4 text-muted-foreground">N/A - N/A</td>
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
        {r.status !== "record" && approvedName && <><dt className="text-muted-foreground">{$ui(r.status === "rejected" ? "Rejected by" : "Approved by")}</dt><dd>{approvedName}{r.approved_at && <span className="ml-2 text-muted-foreground">· {timestamp(r.approved_at)}</span>}</dd></>}
        {r.rejection_reason && <><dt className="text-rose-600">{$ui("Rejection Reason")}</dt><dd className="whitespace-pre-wrap text-rose-600">{r.rejection_reason}</dd></>}
      </dl>
    </section>

    <section aria-labelledby="detail-approvers-heading" className="space-y-4">
      <h2 id="detail-approvers-heading" className={headingClass}>{$ui("Approvers Info")}</h2>
      {r.time_request_approval_progress?.steps ? (
        <div className="divide-y divide-border overflow-hidden rounded-md border border-border">
          {r.time_request_approval_progress.steps.map(step => (
            <div key={step.id} className="space-y-2 px-4 py-3">
              <p className="font-semibold">{$ui("Step")} {step.step} · {step.title}{step.condition && ` · ${step.condition}`}</p>
              {step.reviewer_ids.map(id => (
                <div key={id} className="flex items-center justify-between gap-2">
                  <span>{reviewerNames?.[r.time_request_approval_progress?.reviewer_ids.indexOf(id) ?? -1] || (id === approver?.id ? approverName : "") || $ui("Assigned reviewer")}</span>
                  {step.approved_ids?.includes(id)
                    ? <DetailStatus status="approved" />
                    : r.status === "pending" && r.time_request_approval_progress?.current_step === step.step
                      && <DetailStatus status="pending" />}
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : r.time_request_approval_progress ? (
        <div className="overflow-hidden rounded-md border border-border">
          <div className="bg-muted px-4 py-2 font-semibold">
            {$ui({ supervisor: "Line Supervisor", and: "AND — All reviewers must approve", or: "OR — Any reviewer can approve" }[r.time_request_approval_progress.mode])}
          </div>
          <ul className="divide-y divide-border">
            {r.time_request_approval_progress.reviewer_ids.map((id, index) => {
              const approved = r.time_request_approval_progress?.approved_ids.includes(id);
              const status = approved ? "approved" : r.status === "pending" ? "pending" : null;
              return (
                <li key={id} className="flex items-center justify-between gap-2 px-4 py-3">
                  <span className="font-medium">{reviewerNames?.[index] || (id === approver?.id ? approverName : "") || $ui("Assigned reviewer")}</span>
                  {status && <DetailStatus status={status} />}
                </li>
              );
            })}
          </ul>
        </div>
      ) : approver ? <div className="border border-border">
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
