import type { TimeRequest } from "../../types";
import type { ResolvedShiftSchedule } from "../../utils/scheduleDisplayUtils";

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

export function TimeRequestDetailContent(props: Readonly<TimeRequestDetailContentProps>) {
  const { request: r, employee: emp, approver, employeeName: empName, initials, biometricId: bioId } = props;
  const { locationName, dateLabel: dmy, dayLabel: day, shiftTitle, windows, totalShiftHours, hasIn, hasOut, netHours, requestedOn: formattedReqOn, requestedBy: requestedByName } = props;

  return (
    <div className="p-5 space-y-5">
      {/* Employee Profile Summary Card */}
      <div className="p-4 rounded-xl bg-gray-50/80 dark:bg-slate-800/50 border border-gray-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden ring-2 ring-white dark:ring-slate-800">
            {emp?.avatar_url ? (
              <img src={emp.avatar_url} alt={empName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#253C7D] to-[#17254E] text-white flex items-center justify-center font-bold text-sm">
                {initials}
              </div>
            )}
          </div>
          <div>
            <p className="font-bold text-gray-900 dark:text-slate-100 text-sm leading-tight">
              {empName}
            </p>
            <div className="flex items-center gap-2 mt-1">
              {bioId && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  <i className="ri-fingerprint-line text-[#0077b6] dark:text-sky-400" />
                  <span>{bioId}</span>
                </span>
              )}
              <span className="text-xs text-gray-500 dark:text-slate-400">
                {emp?.position || emp?.role || "Staff Member"}
              </span>
            </div>
          </div>
        </div>

        <div className="text-right">
          <p className="text-xs font-bold uppercase tracking-tight text-gray-800 dark:text-slate-200">
            {emp?.department || "—"}
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
            <i className="ri-building-line text-gray-400" />
            <span>{locationName}</span>
          </span>
        </div>
      </div>

      {/* Request Information Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {/* Date & Shift */}
        <div className="p-3.5 rounded-xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
          <p className="font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
            Adjustment Date
          </p>
          <div className="flex items-center gap-2">
            <p className="text-sm font-bold text-gray-900 dark:text-slate-100">{dmy}</p>
            <span className="px-1.5 py-0.2 text-[10.5px] font-semibold rounded border bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700">
              {day}
            </span>
          </div>
          <div className="pt-2 border-t border-gray-100 dark:border-slate-800">
            <p className="text-[11px] font-semibold text-gray-800 dark:text-slate-200 flex items-center gap-1">
              <i className="ri-calendar-schedule-line text-[#0077b6] dark:text-sky-400 text-xs" />
              <span>{shiftTitle}</span>
            </p>
            <div className="mt-1 space-y-0.5 text-[11px] text-gray-600 dark:text-slate-400">
              {windows.map((w, i) => (
                <div key={w.id || i} className="flex items-center gap-1">
                  <i className="ri-time-line text-gray-400 text-[10px]" />
                  <span>{w.time_in} - {w.time_out}</span>
                </div>
              ))}
              <p className="text-[10px] text-gray-500">{Number(totalShiftHours).toFixed(2)} Hours</p>
            </div>
          </div>
        </div>

        {/* Requested Punches */}
        <div className="p-3.5 rounded-xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
          <div className="flex items-center justify-between">
            <p className="font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
              Requested Punch
            </p>
            <span className="px-1.5 py-0.2 text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              {r.request_type}
            </span>
          </div>

          <div className="space-y-1 pt-0.5">
            {r.requested_time_in && (
              <div className="flex items-center gap-1.5 text-teal-600 dark:text-teal-400 font-semibold text-xs">
                <i className="ri-login-box-line text-xs" />
                <span>In: {r.requested_time_in.slice(0, 5)}</span>
              </div>
            )}
            {r.requested_time_out && (
              <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-semibold text-xs">
                <i className="ri-logout-box-line text-xs" />
                <span>Out: {r.requested_time_out.slice(0, 5)}</span>
              </div>
            )}
          </div>

          {hasIn && hasOut && (
            <p className="text-[11px] font-semibold text-gray-500 dark:text-slate-400">
              Duration: {netHours}
            </p>
          )}

          <div className="pt-2 border-t border-gray-100 dark:border-slate-800">
            <p className="text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
              Supervisor (Approver)
            </p>
            {approver ? (
              <div className="flex items-center gap-1.5 mt-1">
                <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-[#253C7D] dark:text-sky-300 flex items-center justify-center font-bold text-[10px]">
                  {(approver.first_name?.[0] || "S").toUpperCase()}
                </div>
                <span className="font-medium text-gray-700 dark:text-slate-300 text-xs">
                  {approver.first_name} {approver.last_name}
                </span>
              </div>
            ) : (
              <span className="text-gray-400 italic text-[11px]">Unassigned</span>
            )}
          </div>
        </div>
      </div>

      {/* Reason & Remark */}
      <div className="p-3.5 rounded-xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
        <p className="font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
          Adjustment Reason / Remark
        </p>
        <p className="text-xs text-gray-800 dark:text-slate-200 leading-relaxed font-semibold">
          {r.reason || "Manual adjustment requested"}
        </p>
        {r.remark && (
          <p className="text-[11px] text-gray-600 dark:text-slate-400 pt-2 border-t border-gray-100 dark:border-slate-800">
            <span className="font-semibold text-gray-700 dark:text-slate-300">Remark:</span> {r.remark}
          </p>
        )}
        <div className="flex items-center gap-1.5 text-[10.5px] pt-2 border-t border-gray-100 dark:border-slate-800 flex-wrap">
          <span className="inline-flex items-center px-2 py-0.5 rounded border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/60 whitespace-nowrap shadow-2xs">
            <span className="text-gray-400 dark:text-slate-500 mr-1">Requested on:</span>
            <span className="font-medium text-gray-700 dark:text-slate-300">{formattedReqOn}</span>
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/60 whitespace-nowrap shadow-2xs">
            <span className="text-gray-400 dark:text-slate-500 mr-1">Requested by:</span>
            <span className="font-medium text-gray-700 dark:text-slate-300">{requestedByName}</span>
          </span>
        </div>
      </div>

      {/* Attachment */}
      {r.attachment_url && (
        <div className="p-3.5 rounded-xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="ri-attachment-2 text-[#0077b6] dark:text-sky-400 text-base" />
            <span className="text-xs text-gray-700 dark:text-slate-300 font-medium truncate max-w-[240px]">
              {r.attachment_name || "Attachment"}
            </span>
          </div>
          <a
            href={r.attachment_url}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1 text-xs font-bold text-white bg-[#0077b6] hover:bg-[#005a8c] rounded-lg transition-colors flex items-center gap-1 shadow-2xs"
          >
            <span>View File</span>
            <i className="ri-external-link-line" />
          </a>
        </div>
      )}

      {/* Rejection Reason */}
      {r.rejection_reason && (
        <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/60 dark:bg-rose-950/20 text-xs">
          <p className="font-bold text-rose-700 dark:text-rose-400 mb-1 flex items-center gap-1">
            <i className="ri-error-warning-line" />{" "}
            Rejection Reason
          </p>
          <p className="text-rose-900 dark:text-rose-200">{r.rejection_reason}</p>
        </div>
      )}
    </div>
  );
}
