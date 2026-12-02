import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { useUiText } from "@/hooks/useUiText";
import { ownAttendance } from "../api/selfServiceApi";
import type { AttendanceRecord, BranchGeofence } from "../types";
import { AttendanceDayReview } from "../components/attendance/detail/AttendanceDayReview";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export default function AttendanceDetailPage() {
  const $ui = useUiText();
  const navigate = useNavigate();
  const { date = "" } = useParams<{ date: string }>();
  const isValidDate = DATE_PATTERN.test(date);
  const [record, setRecord] = useState<AttendanceRecord | null>(null);
  const [office, setOffice] = useState<BranchGeofence | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isValidDate) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);

    Promise.all([
      ownAttendance(date, date).catch(() => [] as AttendanceRecord[]),
      api.get<{ site: BranchGeofence | null }>("/attendance/my-site").catch(() => ({ site: null as BranchGeofence | null })),
    ])
      .then(([rows, site]) => {
        if (cancelled) return;
        setRecord((rows || []).find((row) => String(row.date).slice(0, 10) === date) ?? null);
        setOffice(site?.site ?? null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [date, isValidDate]);

  const goBack = () => navigate("/self-service?tab=attendance");

  return (
    <div className="min-h-screen bg-muted p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-3xl space-y-4">
        {!record && (
          <header className="flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              aria-label={$ui("Back")}
              title={$ui("Back")}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-2xs transition-colors hover:bg-accent"
            >
              <i aria-hidden="true" className="ri-arrow-left-line text-sm" />
            </button>
            <div>
              <p className="text-xs font-medium tracking-wide text-primary">{$ui("Review your day")}</p>
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{$ui("Attendance Detail")}</h1>
            </div>
          </header>
        )}

        {loading ? (
          <div className="space-y-4" role="status" aria-busy="true" aria-label={$ui("Attendance Detail")}>
            <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
              <div className="h-4 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-4 space-y-3">
                <div className="h-10 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="h-10 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
              <div className="h-4 w-28 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-3 h-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        ) : !isValidDate ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center text-muted-foreground">
            <i aria-hidden="true" className="ri-calendar-close-line mb-2 block text-2xl" />
            <p className="text-xs">{$ui("No attendance record for this date")}</p>
          </div>
        ) : record ? (
          <AttendanceDayReview date={date} record={record} office={office} onBack={goBack} />
        ) : (
          <div className="rounded-2xl border border-border bg-card p-10 text-center text-muted-foreground">
            <i aria-hidden="true" className="ri-fingerprint-line mb-2 block text-2xl" />
            <p className="text-xs font-semibold text-foreground">{$ui("No attendance record for this date")}</p>
            <p className="mt-0.5 text-[11px]">{$ui("No clock-in/out records for this period.")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
