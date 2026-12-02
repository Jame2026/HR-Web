import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
import { calcRecordMinutes, fmtHM } from "../../../selfServiceUtils";
import type { BranchGeofence } from "../../../types";
import { AttendanceDetailTimeline } from "./AttendanceDetailTimeline";
import { AttendanceLocationMap } from "./AttendanceLocationMap";

export interface AttendanceReviewRecord {
  clock_in: string | null;
  clock_out: string | null;
  clock_in_latitude?: number | null;
  clock_in_longitude?: number | null;
  clock_out_latitude?: number | null;
  clock_out_longitude?: number | null;
  hours_worked?: number | null;
  status: string;
  late_minutes?: number | null;
  early_leave_minutes?: number | null;
}

interface AttendanceDayReviewProps {
  date: string;
  record: AttendanceReviewRecord;
  office: BranchGeofence | null;
  mapLoading?: boolean;
  onBack?: () => void;
  /**
   * Hide the Check In / Check Out timeline. Used where the host screen already
   * lists the punch times (e.g. the admin Time Log table), so they are not
   * shown twice.
   */
  hideTimeline?: boolean;
}

function formatDisplayDate(value: string): string {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(getUiLocale("en-US"), { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function AttendanceDayReview({ date, record, office, mapLoading = false, onBack, hideTimeline = false }: AttendanceDayReviewProps) {
  const $ui = useUiText();
  const durationLabel = record.hours_worked != null && Number.isFinite(Number(record.hours_worked))
    ? fmtHM(Number(record.hours_worked))
    : fmtHM(calcRecordMinutes(record.clock_in, record.clock_out) / 60);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label={$ui("Back")}
              title={$ui("Back")}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-2xs transition-colors hover:bg-accent"
            >
              <i aria-hidden="true" className="ri-arrow-left-line text-sm" />
            </button>
          )}
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-primary">{$ui("Review your day")}</p>
            <h2 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{formatDisplayDate(date)}</h2>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm dark:bg-slate-100 dark:text-slate-900">
          <i aria-hidden="true" className="ri-time-line" />
          {$ui("{{value0}} worked", { value0: durationLabel })}
        </span>
      </header>

      {!hideTimeline && (
        <AttendanceDetailTimeline
          checkIn={record.clock_in}
          checkOut={record.clock_out}
          checkInGps={record.clock_in_latitude != null && record.clock_in_longitude != null}
          checkOutGps={record.clock_out_latitude != null && record.clock_out_longitude != null}
        />
      )}
      <AttendanceLocationMap
        office={{
          lat: office?.latitude ?? null,
          lng: office?.longitude ?? null,
          radius: office?.geofence_radius_m ?? 100,
          name: office?.name,
        }}
        loading={mapLoading}
        checkIn={{ lat: record.clock_in_latitude ?? null, lng: record.clock_in_longitude ?? null }}
        checkOut={{ lat: record.clock_out_latitude ?? null, lng: record.clock_out_longitude ?? null }}
      />
    </div>
  );
}
