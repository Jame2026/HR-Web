import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatHours, formatLateDuration, shortDayLabel, statusLabel, type AttendanceRecord } from "../deriveAnalytics";
import { recordStatusClass } from "../analyticsExport";
import { getUiLocale } from "@/i18n/locale";

const PAGE_SIZE = 10;

interface RecentAttendanceTableProps {
  records: AttendanceRecord[];
}

export const RecentAttendanceTable = memo(function RecentAttendanceTable({ records }: RecentAttendanceTableProps) {
  const $ui = useAppUiText();
  const locale = getUiLocale("en-US");
  const navigate = useNavigate();
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const rows = useMemo(
    () => records.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [records, safePage],
  );

  const first = records.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const last = Math.min(safePage * PAGE_SIZE, records.length);

  const openEmployee = (record: AttendanceRecord) => {
    // The profile route takes the employee UUID; the code column is display only.
    if (record.employeeId) navigate(`/employees/${record.employeeId}`);
  };

  return (
    <section className="rounded-2xl border border-border bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-foreground">{$ui("Recent Attendance Records")}</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {$ui("Newest punches first")}
          </p>
        </div>
        <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
          {records.length.toLocaleString()} {$ui("Records")}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="grid place-items-center px-4 py-12 text-xs text-muted-foreground">
          {$ui("No attendance records in this range")}
        </p>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th scope="col" className="px-4 py-2.5">{$ui("Employee")}</th>
                  <th scope="col" className="px-3 py-2.5">{$ui("Employee ID")}</th>
                  <th scope="col" className="px-3 py-2.5">{$ui("Department")}</th>
                  <th scope="col" className="px-3 py-2.5">{$ui("Check In")}</th>
                  <th scope="col" className="px-3 py-2.5">{$ui("Check Out")}</th>
                  <th scope="col" className="px-3 py-2.5 text-right">{$ui("Working Hours")}</th>
                  <th scope="col" className="px-3 py-2.5 text-right">{$ui("Late Duration")}</th>
                  <th scope="col" className="px-3 py-2.5">{$ui("Attendance Status")}</th>
                  <th scope="col" className="px-4 py-2.5 text-right">{$ui("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((record) => (
                  <tr key={record.id} className="transition-colors hover:bg-accent/40">
                    <td className="min-w-0 px-4 py-2.5">
                      <p className="truncate font-semibold text-foreground">{record.employeeName}</p>
                      <p className="truncate text-[10px] text-muted-foreground">{shortDayLabel(record.date, locale)}</p>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-muted-foreground">{record.employeeCode}</td>
                    <td className="min-w-0 px-3 py-2.5">
                      <span className="block truncate text-foreground">{record.department}</span>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-foreground">{record.clockIn || "—"}</td>
                    <td className="px-3 py-2.5 tabular-nums text-foreground">{record.clockOut || "—"}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-foreground">{formatHours(record.hours)}</td>
                    <td className={`px-3 py-2.5 text-right tabular-nums ${record.lateMinutes > 0 ? "font-semibold text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}>
                      {formatLateDuration(record.lateMinutes)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${recordStatusClass(record)}`}>
                        {$ui(statusLabel(record.status))}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEmployee(record)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border px-2 py-1 text-[10px] font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`${$ui("View Details")}: ${record.employeeName}, ${shortDayLabel(record.date, locale)}`}
                      >
                        <i aria-hidden="true" className="ri-eye-line text-[11px]" />
                        {$ui("View Details")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Stacked cards on phones: the table would need horizontal scrolling. */}
          <ul className="divide-y divide-border md:hidden">
            {rows.map((record) => (
              <li key={record.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-foreground">{record.employeeName}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {record.employeeCode} · {record.department}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${recordStatusClass(record)}`}>
                    {$ui(statusLabel(record.status))}
                  </span>
                </div>
                <dl className="mt-2 grid grid-cols-4 gap-2 text-[10px]">
                  <div>
                    <dt className="text-muted-foreground">{$ui("Check In")}</dt>
                    <dd className="font-semibold tabular-nums text-foreground">{record.clockIn || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{$ui("Check Out")}</dt>
                    <dd className="font-semibold tabular-nums text-foreground">{record.clockOut || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{$ui("Working Hours")}</dt>
                    <dd className="font-semibold tabular-nums text-foreground">{formatHours(record.hours)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{$ui("Late Duration")}</dt>
                    <dd className="font-semibold tabular-nums text-foreground">{formatLateDuration(record.lateMinutes)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-[11px] text-muted-foreground sm:px-5">
            <span>
              {$ui("Showing")}{" "}{first}{" "}{$ui("to")}{" "}{last}{" "}{$ui("of")}{" "}{records.length}{" "}{$ui("records")}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={safePage <= 1}
                  aria-label={$ui("Previous page")}
                  className="grid size-7 place-items-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <i aria-hidden="true" className="ri-arrow-left-s-line text-sm" />
                </button>
                <span className="px-1 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  disabled={safePage >= totalPages}
                  aria-label={$ui("Next page")}
                  className="grid size-7 place-items-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <i aria-hidden="true" className="ri-arrow-right-s-line text-sm" />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
});
