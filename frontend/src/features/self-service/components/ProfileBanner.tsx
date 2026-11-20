import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, type ReactNode } from "react";
import { Button } from "@/shared/components/ui/button";
import type { AttendanceRecord, Employee } from "../types";

interface Props {
  employee: Employee;
  managerName: string;
  todayAttendance?: AttendanceRecord | null;
  onGoToCheckIn?: () => void;
  onClockIn?: () => void;
  onClockOut?: () => void;
  loading?: boolean;
  processing?: boolean;
  reasonForm?: ReactNode;
}

export function ProfileBanner({
  employee,
  managerName,
  todayAttendance,
  onGoToCheckIn,
  onClockIn,
  onClockOut,
  loading = false,
  processing = false,
  reasonForm,
}: Props) {
  const $ui = useAppUiText();
  const [imgError, setImgError] = useState(false);

  const fullName =
    employee.display_name?.trim() ||
    employee.full_name?.trim() ||
    `${employee.last_name || ""} ${employee.first_name || ""}`.trim();
  const avatarSrc = employee.avatar_url || (employee as any).photo_url;
  const isClockedIn = Boolean(todayAttendance?.clock_in);
  const isDayDone = Boolean(todayAttendance?.clock_in && todayAttendance?.clock_out);
  const initials = fullName
    ? fullName.split(" ").filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase()
    : `${employee.last_name?.[0] || ""}${employee.first_name?.[0] || ""}`.toUpperCase();

  const handlePunchClick = () => {
    if (isDayDone) return;
    if (isClockedIn) {
      if (onClockOut) onClockOut();
      else if (onGoToCheckIn) onGoToCheckIn();
    } else {
      if (onClockIn) onClockIn();
      else if (onGoToCheckIn) onGoToCheckIn();
    }
  };

  return (
    <div className="self-service-profile text-card-foreground">
      <div className="self-service-profile-layout">
        <div className="min-w-0 rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted shadow-xs">
              {avatarSrc && !imgError ? (
                <img src={avatarSrc} alt={fullName} onError={() => setImgError(true)} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full select-none items-center justify-center bg-primary text-base font-bold text-primary-foreground">
                  {initials || $ui("EM")}
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="ui-text-title break-words">{fullName || $ui("Employee")}</h2>
              {employee.work_locations?.name ? (
                <span className="ui-text-badge inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <i aria-hidden="true" className="ri-map-pin-2-fill shrink-0" />
                  <span className="min-w-0 break-words">{employee.work_locations.name}</span>
                </span>
              ) : <span className="ui-text-caption">{$ui("Main Office")}</span>}
            </div>
          </div>

          {(employee.email || employee.phone) && (
            <div className="mt-4 space-y-2 border-t border-border pt-4">
              {employee.email && (
                <p className="ui-text-secondary flex items-start gap-2.5">
                  <i aria-hidden="true" className="ri-mail-fill shrink-0" />
                  <span className="min-w-0 break-all">{employee.email}</span>
                </p>
              )}
              {employee.phone && (
                <p className="ui-text-body flex items-start gap-2.5">
                  <i aria-hidden="true" className="ri-phone-fill shrink-0 text-muted-foreground" />
                  <span className="min-w-0 break-words">{employee.phone}</span>
                </p>
              )}
            </div>
          )}

          <div className="mt-4 space-y-3">
            <div className="ui-text-body flex items-start gap-2.5">
              <i aria-hidden="true" className="ri-briefcase-line shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-words">{employee.role || $ui("Staff")}</span>
            </div>
            {managerName && (
              <div className="ui-text-body flex items-start gap-2.5">
                <i aria-hidden="true" className="ri-user-star-line shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-words">{managerName}</span>
              </div>
            )}
            {employee.department && (
              <div className="ui-text-body flex items-start gap-2.5">
                <i aria-hidden="true" className="ri-building-line shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-words">{employee.department}</span>
              </div>
            )}
            <div className="ui-text-emphasis flex min-w-0 items-start gap-2.5">
              <i aria-hidden="true" className="ri-building-2-line shrink-0 text-muted-foreground" />
              <span className="min-w-0 break-words">{employee.branches?.name || $ui("Main BU")}</span>
            </div>
            {employee.join_date && (
              <p className="ui-text-caption flex items-start gap-2.5">
                <i aria-hidden="true" className="ri-calendar-line shrink-0" />
                <span>{$ui("Joined")}{" "}{$ui(new Date(employee.join_date).toLocaleDateString(getUiLocale("en-US"), { month: "short", year: "numeric" }))}</span>
              </p>
            )}
          </div>
        </div>

        <div className="self-service-profile-attendance rounded-xl border border-border bg-card p-5 shadow-sm">
          <div className="flex h-full flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-2 text-sm font-semibold text-foreground"><i aria-hidden="true" className="ri-time-line text-base" />{$ui("Today's Attendance")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{$ui("Normal attendance overview")}</p>
              </div>
              <span aria-live="polite" className={`text-[11px] font-medium ${isDayDone && !loading ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
                {isDayDone && !loading && <i aria-hidden="true" className="ri-checkbox-circle-line mr-1" />}
                {loading ? $ui("Loading...") : isDayDone ? $ui("Shift Completed") : isClockedIn ? $ui("Checked In") : $ui("Not checked in")}
              </span>
            </div>
            <div className="pt-5">
              {isDayDone && !loading ? (
                <div role="status" className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                  <i aria-hidden="true" className="ri-checkbox-circle-fill text-lg" />
                  <span>{$ui("Shift Completed")}</span>
                </div>
              ) : (onClockIn || onClockOut || onGoToCheckIn) && (
                <Button
                  type={reasonForm ? "submit" : "button"}
                  form={reasonForm ? "attendance-reason-form" : undefined}
                  onClick={reasonForm ? undefined : handlePunchClick}
                  disabled={loading || processing}
                  aria-busy={loading || processing}
                  aria-expanded={Boolean(reasonForm)}
                  className="h-auto min-h-11 w-full whitespace-normal py-3"
                >
                  <i aria-hidden="true" className={`${loading || processing ? "ri-loader-4-line animate-spin" : isClockedIn ? "ri-logout-box-r-line" : "ri-fingerprint-line"} text-lg`} />
                  <span>{loading ? $ui("Loading...") : processing ? (isClockedIn ? $ui("Checking Out...") : $ui("Checking In...")) : isClockedIn ? $ui("Check Out Now") : $ui("Check In Now")}</span>
                </Button>
              )}
            </div>
            {reasonForm && <div className="mt-4">{reasonForm}</div>}
            <dl className="mt-5 grid grid-cols-2 gap-3">
              <div className="min-w-0 rounded-lg border border-border p-3">
                <dt className="ui-text-caption">{$ui("Check In")}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{todayAttendance?.clock_in?.slice(0, 5) || "\u2014"}</dd>
              </div>
              <div className="min-w-0 rounded-lg border border-border p-3">
                <dt className="ui-text-caption">{$ui("Check Out")}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{todayAttendance?.clock_out?.slice(0, 5) || "\u2014"}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
