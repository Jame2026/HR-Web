import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import type { AttendanceRecord, Employee } from "../types";
import { STATUS_STYLES } from "../constants";

interface Props {
  employee: Employee;
  managerName: string;
  todayAttendance?: AttendanceRecord | null;
  onGoToCheckIn?: () => void;
  onClockIn?: () => void;
  onClockOut?: () => void;
  loading?: boolean;
  processing?: boolean;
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
}: Props) {
  const $ui = useAppUiText();
  const [imgError, setImgError] = useState(false);

  const statusMeta = STATUS_STYLES[employee.status || ""] || {
    label: employee.status || "Active",
    className: "text-foreground bg-muted border-border",
    icon: "ri-information-line",
  };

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
    <div className="bg-card text-card-foreground border border-border rounded-xl p-5 lg:p-6 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Avatar & Identity */}
        <div className="flex items-start sm:items-center gap-3.5 sm:gap-5 min-w-0">
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border border-border shadow-2xs bg-slate-900 dark:bg-slate-800">
              {avatarSrc && !imgError ? (
                <img
                  src={avatarSrc}
                  alt={fullName}
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover aspect-square block"
                />
              ) : (
                <div className="w-full h-full bg-primary text-primary-foreground font-bold text-base sm:text-lg flex items-center justify-center select-none">
                  {initials || $ui("EM")}
                </div>
              )}
            </div>
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 z-10 ${
                employee.status === "active" ? "bg-emerald-500" : employee.status === "on_leave" ? "bg-amber-500" : "bg-blue-500"
              }`}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-semibold text-foreground tracking-tight truncate">
                {fullName || $ui("Employee")}
              </h2>
              <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md border ${statusMeta.className}`}>
                <i className={`${statusMeta.icon} text-xs`} />
                {$ui(statusMeta.label)}
              </span>
            </div>

            <p className="text-sm text-foreground font-medium truncate mt-0.5">
              {employee.role || $ui("Staff")}
              {employee.department ? <span className="text-muted-foreground">{" "}•{" "}{employee.department}</span> : ""}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-sm text-muted-foreground">
              {employee.phone && (
                <span className="inline-flex items-center gap-1.5 text-foreground">
                  <i className="ri-phone-line text-muted-foreground text-xs" />
                  <span>{employee.phone}</span>
                </span>
              )}
              {employee.email && (
                <span className="inline-flex items-center gap-1.5 text-foreground truncate">
                  <i className="ri-mail-line text-muted-foreground text-xs" />
                  <span className="truncate max-w-[200px] sm:max-w-none">{employee.email}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Attendance stays visible before the detailed tabs. */}
        <div className="w-full lg:w-80 shrink-0 space-y-4 rounded-xl border border-primary/15 bg-accent/40 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-foreground">{$ui("Attendance")}</p>
            <span aria-live="polite" className="text-xs font-medium text-muted-foreground">
              {loading ? $ui("Loading...") : isDayDone ? $ui("Shift Completed") : isClockedIn ? $ui("Checked In") : $ui("Not checked in")}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-muted-foreground">{$ui("Check In")}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{todayAttendance?.clock_in?.slice(0, 5) || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{$ui("Check Out")}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{todayAttendance?.clock_out?.slice(0, 5) || "—"}</dd>
            </div>
          </dl>
          {(onClockIn || onGoToCheckIn) && (
            <Button
              type="button"
              onClick={handlePunchClick}
              disabled={loading || processing || isDayDone}
              aria-busy={loading || processing}
              className="h-auto w-full min-h-11 whitespace-normal py-3"
              variant={isDayDone ? "secondary" : "default"}
            >
              <i aria-hidden="true" className={`${loading || processing ? "ri-loader-4-line animate-spin" : isDayDone ? "ri-checkbox-circle-line" : isClockedIn ? "ri-logout-box-r-line" : "ri-fingerprint-line"} text-lg`} />
              <span>{loading ? $ui("Loading...") : processing ? (isClockedIn ? $ui("Checking Out...") : $ui("Checking In...")) : isDayDone ? $ui("Shift Completed") : isClockedIn ? $ui("Check Out Now") : $ui("Check In Now")}</span>
            </Button>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <i className="ri-building-2-line text-muted-foreground text-xs" />
              <span>{employee.branches?.name || $ui("Main BU")}</span>
            </span>
            {employee.join_date && (
              <span className="flex items-center gap-1">
                <i className="ri-calendar-line text-muted-foreground text-xs" />
                <span>{$ui("Joined")}{" "}{$ui(new Date(employee.join_date).toLocaleDateString(getUiLocale("en-US"), { month: "short", year: "numeric" }))}</span>
              </span>
            )}
            {managerName && (
              <span className="flex items-center gap-1 truncate max-w-[180px]">
                <i className="ri-user-star-line text-muted-foreground text-xs" />
                <span>{managerName}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
