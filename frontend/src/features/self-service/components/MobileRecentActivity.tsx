import { useMemo } from "react";
import { getUiLocale } from "@/i18n/locale";
import { useUiText } from "@/hooks/useUiText";
import { DEFAULT_TIMEZONE, todayYMD } from "@/lib/date";
import type { AttendanceRecord } from "../types";

interface ActivityEvent {
  id: string;
  action: "Check In" | "Check Out";
  date: string;
  time: string;
  timestamp: number;
  gpsVerified: boolean;
  status: "On time" | "Late" | "Early check out";
}

function eventTimestamp(record: AttendanceRecord, time: string): number {
  const value = new Date(`${record.date}T${time}`).getTime();
  if (Number.isFinite(value)) return value;
  return new Date(record.created_at).getTime() || 0;
}

function formatTime(value: string): string {
  const [hours, minutes] = value.split(":");
  const hour = Number(hours);
  if (!Number.isFinite(hour) || !minutes) return value;
  return `${hour % 12 || 12}:${minutes} ${hour >= 12 ? "PM" : "AM"}`;
}

function formatDate(value: string): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(getUiLocale("en-US"), { day: "2-digit", month: "short" });
}

export function MobileRecentActivity({ records, timeZone = DEFAULT_TIMEZONE }: { records: AttendanceRecord[]; timeZone?: string }) {
  const tx = useUiText();
  const activities = useMemo(() => {
    const today = todayYMD(timeZone);
    const events: ActivityEvent[] = [];
    for (const record of records) {
      if (record.date !== today) continue;
      if (record.clock_in) {
        events.push({
          id: `${record.id}-check-in`,
          action: "Check In",
          date: record.date,
          time: record.clock_in,
          timestamp: eventTimestamp(record, record.clock_in),
          gpsVerified: record.clock_in_latitude != null && record.clock_in_longitude != null,
          // An exempt employee is never reported late, whatever the stored row says.
          status:
            record.late_exempt !== true && (record.status === "late" || record.late_minutes > 0)
              ? "Late"
              : "On time",
        });
      }
      if (record.clock_out) {
        events.push({
          id: `${record.id}-check-out`,
          action: "Check Out",
          date: record.date,
          time: record.clock_out,
          timestamp: eventTimestamp(record, record.clock_out),
          gpsVerified: record.clock_out_latitude != null && record.clock_out_longitude != null,
          status: record.early_leave_minutes > 0 ? "Early check out" : "On time",
        });
      }
    }
    return events.sort((a, b) => b.timestamp - a.timestamp);
  }, [records, timeZone]);

  return (
    <section aria-label={tx("Recent Activity")} className="rounded-2xl border border-slate-100 bg-card p-4 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.25)] dark:border-border">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-foreground">{tx("Recent Activity")}</h2>
        {activities.length > 0 && (
          <span className="min-w-6 rounded-full bg-slate-100 px-2 py-0.5 text-center text-[10px] font-semibold text-muted-foreground dark:bg-muted">
            {activities.length}
          </span>
        )}
      </div>

      {activities.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 text-center text-muted-foreground">
          <i aria-hidden="true" className="ri-history-line mb-2 text-2xl" />
          <p className="text-xs">{tx("No activity recorded yet")}</p>
        </div>
      ) : (
        <ol className="divide-y divide-slate-100 dark:divide-border">
          {activities.slice(0, 6).map((activity) => (
            <li key={activity.id} className="flex items-center gap-3 py-3 first:pt-1 last:pb-1">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${activity.action === "Check In" ? "bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-300" : "bg-rose-50 text-rose-500 dark:bg-rose-950/50 dark:text-rose-300"}`}>
                <i aria-hidden="true" className={`${activity.action === "Check In" ? "ri-login-circle-line" : "ri-logout-circle-line"} text-lg`} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground">{tx(activity.action)}</p>
                <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                  {activity.gpsVerified ? tx("GPS verified") : formatDate(activity.date)}
                  {" · "}{formatTime(activity.time)}
                </p>
              </div>
              <span className={`shrink-0 text-[10px] font-semibold ${activity.status === "On time" ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                {tx(activity.status)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
