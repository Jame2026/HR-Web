import { useUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Avatar, AvatarImage, AvatarFallback } from "@/shared/components/ui/avatar";
import { getUiLocale } from "@/i18n/locale";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";
import { formatYMDToDMY } from "../../hooks/attendanceDateRangeUtils";
import type { TimeRequest } from "../../types";
import type { TimeRequestDecision } from "./TimeRequestDecisionDialog";
import { TimeRequestRowActionMenu } from "./TimeRequestRowActionMenu";

interface TimeRequestTableRowProps {
  request: TimeRequest;
  index: number;
  canApprove: boolean;
  isActioning: boolean;
  onDecision: (request: TimeRequest, action: TimeRequestDecision) => void;
  onViewDetails?: (r: TimeRequest) => void;
  onDelete?: (r: TimeRequest) => void;
}

const cell = "px-3.5 py-3 align-middle";
/** Punch remark text without wrapping brackets, with Clock Out on its own line. */
const punchText = (value?: string | null) => value
  ? value.trim().replace(/^\(([\s\S]*)\)$/, "$1").replace(/[ \t]*\n?[ \t]*(Clock Out:)/gi, "\n$1").trim()
  : "—";

/** Punch remarks as aligned Clock In / Clock Out rows. */
function PunchRemarks({ value }: { value?: string | null }) {
  const $ui = useUiText();
  return <div className="space-y-0.5">
    {punchText(value).split("\n").map((line, index) => {
      const punch = /^(Clock In|Clock Out):\s*(.*)$/i.exec(line);
      return punch ? (
        <div key={index} className="grid grid-cols-[4.5rem_auto_minmax(0,1fr)] items-start gap-x-1.5">
          <span className="whitespace-nowrap">{$ui(punch[1])}</span>
          <span>:</span>
          <span className="min-w-0 break-words">{punch[2]}</span>
        </div>
      ) : <div key={index} className="break-words">{line}</div>;
    })}
  </div>;
}
const statuses = {
  record: { label: "Recorded", dot: "bg-sky-500", text: "text-sky-700 dark:text-sky-400" },
  pending: { label: "Pending", dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-400" },
  approved: { label: "Approved", dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400" },
  rejected: { label: "Rejected", dot: "bg-rose-500", text: "text-rose-700 dark:text-rose-400" },
  voided: { label: "Voided", dot: "bg-slate-400", text: "text-muted-foreground" },
  cancelled: { label: "Cancelled", dot: "bg-slate-400", text: "text-muted-foreground" },
};

/**
 * Show the translated status dot and label, defaulting to Pending styling.
 */
function RequestStatus({ status }: Readonly<{ status: TimeRequest["status"] }>) {
  const $ui = useUiText();
  const style = statuses[status] || statuses.pending;
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden="true" className={`size-2 rounded-full ${style.dot}`} /><span className={`text-xs font-medium ${style.text}`}>{$ui(style.label)}</span></span>;
}

/**
 * Show employee identity with avatar fallback and a link to details.
 */
function RequestEmployee({ request, onInspect }: Readonly<{ request: TimeRequest; onInspect?: () => void }>) {
  const $ui = useUiText();
  const name = getAttendanceEmployeeName(request.employees);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("");
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar className="size-[34px] ring-1 ring-inset ring-border">
        <AvatarImage src={request.employees?.avatar_url || undefined} alt="" className="object-cover" />
        <AvatarFallback className="bg-slate-100 text-slate-600">{initials}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <button type="button" onClick={onInspect} className="block max-w-full cursor-pointer truncate text-left text-[13px] font-semibold text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{name}</button>
        {request.employees?.employee_code && <div className="mt-0.5 inline-flex rounded-none border border-border bg-white px-1.5 py-0.5 text-[11px] leading-none tabular-nums text-slate-600">{$ui("ID")} {request.employees.employee_code}</div>}
      </div>
    </div>
  );
}

/**
 * Format request timestamps in Cambodia time and the current locale.
 */
function requestedAt(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat(getUiLocale("en-GB"), { timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}
/**
 * Display requested clock-in/out times, using an em dash for missing corrections.
 */
function requestTimes(request: TimeRequest) {
  /**
   * Extract HH:mm from a clock or ISO string, or return an em dash.
   */
  const time = (value?: string | null) => value ? (value.includes("T") ? value.split("T")[1] : value).slice(0, 5) : "—";
  return `${time(request.requested_time_in)} – ${time(request.requested_time_out)}`;
}
/**
 * Share the same permission-aware actions between table rows and cards.
 */
function RequestActions(props: Readonly<TimeRequestTableRowProps>) {
  return <TimeRequestRowActionMenu request={props.request} canApprove={props.canApprove} isActioning={props.isActioning} onDecision={props.onDecision} onViewDetails={props.onViewDetails} onDelete={props.onDelete} />;
}

function RequestReviewer({ request: r }: { request: TimeRequest }) {
  const $ui = useUiText();
  const names = r.approval_approver_names?.join(", ");
  if (r.status === "pending" && names) {
    const waiting = $ui("Waiting for {{name}}", { name: names });
    return <p className="mt-0.5 max-w-[320px] break-words text-[11px] font-medium leading-4 text-primary" title={waiting}>{waiting}</p>;
  }
  const label = r.status === "record" ? r.creator_name
    : names || r.approved_by_name || (r.approvers && getAttendanceEmployeeName(r.approvers));
  return (
    <p className="mt-0.5 max-w-[320px] break-words text-[11px] leading-4 text-muted-foreground">
      {label && label !== "—" ? <span className="font-medium text-blue-600 dark:text-blue-400" title={label}>{label}</span> : "—"}
    </p>
  );
}

/**
 * Render one desktop request row using its paginated row number.
 */
export const TimeRequestTableRow = memo(function TimeRequestTableRow(props: TimeRequestTableRowProps) {
  const $ui = useUiText();
  const { request: r, index, onViewDetails } = props;
  return (
    <tr className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40">
      <td className={`${cell} text-xs tabular-nums text-muted-foreground`}>{index + 1}</td>
      <td className={cell}><RequestEmployee request={r} onInspect={() => onViewDetails?.(r)} /></td>
      <td className={`${cell} whitespace-nowrap`}>
        <button type="button" onClick={() => onViewDetails?.(r)} className="cursor-pointer text-[13px] font-semibold tabular-nums text-foreground hover:text-primary">{formatYMDToDMY(r.date?.slice(0, 10))}</button>
      </td>
      <td className={cell}>
        <div className="whitespace-nowrap text-[13px] font-medium tabular-nums text-foreground">{requestTimes(r)}</div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">{$ui(r.request_type === "in" ? "Clock In" : r.request_type === "out" ? "Clock Out" : "Clock In / Out")}</div>
      </td>
      <td className={cell}>
        <div className="max-w-[220px] text-[13px] leading-5 text-muted-foreground" title={r.remark || undefined}><PunchRemarks value={r.remark} /></div>
        <RequestReviewer request={r} />
      </td>
      <td className={`${cell} text-center`}><RequestStatus status={r.status} /></td>
      <td className="px-2 py-1 text-right"><RequestActions {...props} /></td>
    </tr>
  );
});

/**
 * Render one mobile request card with the same actions as the desktop table.
 */
export const TimeRequestCard = memo(function TimeRequestCard(props: TimeRequestTableRowProps) {
  const $ui = useUiText();
  const { request: r, onViewDetails } = props;
  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0"><RequestEmployee request={r} onInspect={() => onViewDetails?.(r)} /></div>
        <RequestActions {...props} />
      </div>
      <button type="button" onClick={() => onViewDetails?.(r)} className="mt-3 flex w-full cursor-pointer items-center justify-between gap-3 border-t border-border pt-3 text-left">
        <span><span className="block text-[11px] text-muted-foreground">{$ui("Adjustment Date")}</span><span className="mt-1 block text-sm font-semibold tabular-nums">{formatYMDToDMY(r.date?.slice(0, 10))}</span></span>
        <span className="text-right"><span className="block text-[11px] text-muted-foreground">{$ui("Requested Time")}</span><span className="mt-1 block text-sm font-medium tabular-nums">{requestTimes(r)}</span></span>
      </button>
      <p className="mt-3 break-words whitespace-pre-line text-[13px] text-foreground">{punchText(r.reason)}</p>
      {r.remark && r.remark !== r.reason && <p className="mt-1 break-words whitespace-pre-line text-xs text-muted-foreground">{$ui("Remark")}: {punchText(r.remark)}</p>}
      {r.status === "pending" && !!r.approval_approver_names?.length && <RequestReviewer request={r} />}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] text-muted-foreground">{$ui("Requested")} {requestedAt(r.created_at)}</span><RequestStatus status={r.status} /></div>
    </article>
  );
});
