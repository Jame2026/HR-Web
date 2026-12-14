import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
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

export function AttendanceDayReview({
  date,
  record,
  office,
  mapLoading = false,
  onBack,
  hideTimeline = false,
}: Readonly<AttendanceDayReviewProps>) {
  const $ui = useUiText();

  return (
    <div className="w-full space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-primary">{$ui("Review your day")}</p>
          <h2 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-2xl">{formatDisplayDate(date)}</h2>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-bold text-foreground shadow-2xs transition-colors hover:bg-accent dark:bg-card"
          >
            <i aria-hidden="true" className="ri-arrow-left-line text-sm" />
            <span>{$ui("Back")}</span>
          </button>
        )}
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
