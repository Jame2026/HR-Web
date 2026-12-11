import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { TimeRequest } from "../../types";
import type { ResolvedShiftSchedule } from "../../utils/scheduleTypes";

interface TimeRequestDetailContentProps {
  readonly request: TimeRequest;
  readonly employee: TimeRequest["employees"];
  readonly approver: TimeRequest["approvers"];
  readonly employeeName: string;
  readonly initials: string;
  readonly biometricId: string;
  readonly locationName: string;
  readonly dateLabel: string;
  readonly dayLabel: string;
  readonly shiftTitle: string;
  readonly windows: ResolvedShiftSchedule["windows"];
  readonly totalShiftHours: number;
  readonly hasIn: boolean;
  readonly hasOut: boolean;
  readonly netHours: string;
  readonly requestedOn: string;
  readonly requestedBy: string;
}

/**
 * Render employee, schedule, punch, and request details from precomputed values.
 */
export function TimeRequestDetailContent(props: Readonly<TimeRequestDetailContentProps>) {
  const $ui = useAppUiText();
  const { request: r, employee: emp, approver, employeeName: empName, initials, biometricId: bioId } = props;
  const { locationName, dateLabel: dmy, dayLabel: day, shiftTitle, windows, totalShiftHours, hasIn, hasOut, netHours, requestedOn: formattedReqOn, requestedBy: requestedByName } = props;

  return (
    <div className="p-5 space-y-5">
      {/* Employee Profile Summary Card */}
      <div className="p-4 rounded-xl bg-muted border border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-700 text-foreground flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden ring-2 ring-white dark:ring-slate-800">
            {emp?.avatar_url ? (
              <img src={emp.avatar_url} alt={empName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary to-[#17254E] text-white flex items-center justify-center font-bold text-sm">
                {initials}
              </div>
            )}
          </div>
          <div>
            <p className="font-bold text-foreground text-sm leading-tight">
              {empName}
            </p>
            <div className="flex items-center gap-2 mt-1">
              {bioId && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-white text-foreground border border-border">
                  <i className="ri-fingerprint-line text-[#0077b6] dark:text-sky-400" />
                  <span>{bioId}</span>
                </span>
              )}
              <span className="text-xs text-muted-foreground">
                {emp?.position || emp?.role || $ui("Staff Member")}
              </span>
            </div>
          </div>
        </div>

        <div className="text-right">
          <p className="text-xs font-bold uppercase tracking-tight text-foreground">
            {emp?.department || "—"}
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground mt-0.5">
            <i className="ri-building-line text-muted-foreground" />
            <span>{locationName}</span>
          </span>
        </div>
      </div>

      {/* Request Information Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {/* Date & Shift */}
        <div className="p-3.5 rounded-xl border border-border bg-white space-y-2">
          <p className="font-bold text-muted-foreground uppercase tracking-wider text-[10px]">{$ui("Adjustment Date")}</p>
          <div className="flex items-center gap-2">
            <p className="text-sm font-bold text-foreground">{dmy}</p>
            <span className="px-1.5 py-0.2 text-[10.5px] font-semibold rounded border bg-muted text-foreground border-border">
              {day}
            </span>
          </div>
          <div className="pt-2 border-t border-border">
            <p className="text-[11px] font-semibold text-foreground flex items-center gap-1">
              <i className="ri-calendar-schedule-line text-[#0077b6] dark:text-sky-400 text-xs" />
              <span>{$ui(shiftTitle)}</span>
            </p>
            <div className="mt-1 space-y-0.5 text-[11px] text-foreground">
              {windows.map((w, i) => (
                <div key={w.id || i} className="flex items-center gap-1">
                  <i className="ri-time-line text-muted-foreground text-[10px]" />
                  <span>{w.time_in} - {w.time_out}</span>
                </div>
              ))}
              <p className="text-[10px] text-muted-foreground">{$ui(Number(totalShiftHours).toFixed(2))}{" "}{$ui("Hours")}</p>
            </div>
          </div>
        </div>

        {/* Requested Punches */}
        <div className="p-3.5 rounded-xl border border-border bg-white space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-bold text-muted-foreground uppercase tracking-wider text-[10px]">{$ui("Requested Punch")}</p>
            <span className="px-1.5 py-0.2 text-[10px] font-bold uppercase tracking-wider bg-muted text-foreground border border-border">
              {r.request_type}
            </span>
          </div>

          <div className="space-y-1 pt-0.5">
            {r.requested_time_in && (
              <div className="flex items-center gap-1.5 text-teal-600 dark:text-teal-400 font-semibold text-xs">
                <i className="ri-login-box-line text-xs" />
                <span>{$ui("In:")}{" "}{$ui(r.requested_time_in.slice(0, 5))}</span>
              </div>
            )}
            {r.requested_time_out && (
              <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-semibold text-xs">
                <i className="ri-logout-box-line text-xs" />
                <span>{$ui("Out:")}{" "}{$ui(r.requested_time_out.slice(0, 5))}</span>
              </div>
            )}
          </div>

          {hasIn && hasOut && (
            <p className="text-[11px] font-semibold text-muted-foreground">{$ui("Duration:")}{netHours}
            </p>
          )}

          <div className="pt-2 border-t border-border">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{$ui("Supervisor (Approver)")}</p>
            {approver ? (
              <div className="flex items-center gap-1.5 mt-1">
                <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-primary dark:text-sky-300 flex items-center justify-center font-bold text-[10px]">
                  {$ui((approver.first_name?.[0] || "S").toUpperCase())}
                </div>
                <span className="font-medium text-foreground text-xs">
                  {approver.first_name} {approver.last_name}
                </span>
              </div>
            ) : (
              <span className="text-muted-foreground italic text-[11px]">{$ui("Unassigned")}</span>
            )}
          </div>
        </div>
      </div>

      {/* Reason & Remark */}
      <div className="p-3.5 rounded-xl border border-border bg-white space-y-2">
        <p className="font-bold text-muted-foreground uppercase tracking-wider text-[10px]">{$ui("Adjustment Reason / Remark")}</p>
        <p className="text-xs text-foreground leading-relaxed font-semibold">
          {r.reason || $ui("Manual adjustment requested")}
        </p>
        {r.remark && (
          <p className="text-[11px] text-foreground pt-2 border-t border-border">
            <span className="font-semibold text-foreground">{$ui("Remark:")}</span> {r.remark}
          </p>
        )}
        <div className="flex items-center gap-1.5 text-[10.5px] pt-2 border-t border-border flex-wrap">
          <span className="inline-flex items-center px-2 py-0.5 rounded border border-border bg-muted whitespace-nowrap shadow-2xs">
            <span className="text-muted-foreground mr-1">{$ui("Requested on:")}</span>
            <span className="font-medium text-foreground">{formattedReqOn}</span>
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded border border-border bg-muted whitespace-nowrap shadow-2xs">
            <span className="text-muted-foreground mr-1">{$ui("Requested by:")}</span>
            <span className="font-medium text-foreground">{requestedByName}</span>
          </span>
        </div>
      </div>

      {/* Attachment */}
      {r.attachment_url && (
        <div className="p-3.5 rounded-xl border border-border bg-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="ri-attachment-2 text-[#0077b6] dark:text-sky-400 text-base" />
            <span className="text-xs text-foreground font-medium truncate max-w-[240px]">
              {r.attachment_name || $ui("Attachment")}
            </span>
          </div>
          <a
            href={r.attachment_url}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1 text-xs font-bold text-white bg-[#0077b6] hover:bg-[#005a8c] rounded-lg transition-colors flex items-center gap-1 shadow-2xs"
          >
            <span>{$ui("View File")}</span>
            <i className="ri-external-link-line" />
          </a>
        </div>
      )}

      {/* Rejection Reason */}
      {r.rejection_reason && (
        <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/60 dark:bg-rose-950/20 text-xs">
          <p className="font-bold text-rose-700 dark:text-rose-400 mb-1 flex items-center gap-1">
            <i className="ri-error-warning-line" />{" "}{$ui("Rejection Reason")}</p>
          <p className="text-rose-900 dark:text-rose-200">{r.rejection_reason}</p>
        </div>
      )}
    </div>
  );
}
