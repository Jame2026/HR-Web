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

    void Promise.all([
      ownAttendance(date, date).catch(() => [] as AttendanceRecord[]),
      api.get<{ site: BranchGeofence | null }>("/attendance/my-site").catch(() => ({ site: null as BranchGeofence | null })),
    ])
      .then(([rows, site]) => {
        if (cancelled) return;
        setRecord((rows || []).find((row) => String(row.date).slice(0, 10) === date) ?? null);
        setOffice(site?.site ?? null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [date, isValidDate]);

  const goBack = () => {
    void Promise.resolve(navigate("/self-service?tab=attendance")).catch(() => undefined);
  };

  const renderDetailBody = () => {
    if (loading) {
      return (
        <output className="block space-y-4" aria-busy="true" aria-label={$ui("Attendance Detail")}>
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
        </output>
      );
    }

    if (!isValidDate) {
      return (
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-muted-foreground">
          <i aria-hidden="true" className="ri-calendar-close-line mb-2 block text-2xl" />
          <p className="text-xs">{$ui("No attendance record for this date")}</p>
        </div>
      );
    }

    if (record) {
      return <AttendanceDayReview date={date} record={record} office={office} onBack={goBack} />;
    }

    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center text-muted-foreground">
        <i aria-hidden="true" className="ri-fingerprint-line mb-2 block text-2xl" />
        <p className="text-xs font-semibold text-foreground">{$ui("No attendance record for this date")}</p>
        <p className="mt-0.5 text-[11px]">{$ui("No clock-in/out records for this period.")}</p>
      </div>
    );
  };

  return (
    <div className="min-h-screen w-full bg-muted p-3 sm:p-4 lg:p-5">
      <div className="w-full space-y-4 sm:space-y-5">
        {!record && (
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="text-xs font-medium tracking-wide text-primary">{$ui("Review your day")}</p>
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{$ui("Attendance Detail")}</h1>
            </div>
            <button
              type="button"
              onClick={goBack}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-bold text-foreground shadow-2xs transition-colors hover:bg-accent dark:bg-card"
            >
              <i aria-hidden="true" className="ri-arrow-left-line text-sm" />
              <span>{$ui("Back")}</span>
            </button>
          </header>
        )}

        {renderDetailBody()}
      </div>
    </div>
  );
}
