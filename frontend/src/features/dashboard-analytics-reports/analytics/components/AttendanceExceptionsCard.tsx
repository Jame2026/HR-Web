import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { shortDayLabel, type AttendanceException } from "../deriveAnalytics";
import { getUiLocale } from "@/i18n/locale";

const KIND_META: Record<
  AttendanceException["kind"],
  { label: string; icon: string; className: string }
> = {
  absent: {
    label: "Absent",
    icon: "ri-user-unfollow-line",
    className: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900",
  },
  late: {
    label: "Late",
    icon: "ri-time-line",
    className: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  },
  missingCheckout: {
    label: "Missing check-out",
    icon: "ri-error-warning-line",
    className: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",
  },
  early: {
    label: "Early leave",
    icon: "ri-logout-box-line",
    className: "bg-muted text-muted-foreground border-border",
  },
};

interface AttendanceExceptionsCardProps {
  exceptions: AttendanceException[];
}

export const AttendanceExceptionsCard = memo(function AttendanceExceptionsCard({
  exceptions,
}: AttendanceExceptionsCardProps) {
  const $ui = useAppUiText();
  const locale = getUiLocale("en-US");

  return (
    <section className="flex h-full flex-col rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5">
      <div className="min-w-0">
        <h2 className="text-sm font-bold text-foreground">{$ui("Attendance Exceptions")}</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {$ui("Late arrivals, absences and missing punches")}
        </p>
      </div>

      {exceptions.length === 0 ? (
        <p className="grid flex-1 place-items-center py-8 text-xs text-muted-foreground">
          {$ui("No exceptions in this range")}
        </p>
      ) : (
        <ul className="mt-3 flex-1 divide-y divide-border">
          {exceptions.map((item) => {
            const meta = KIND_META[item.kind];
            return (
              <li key={`${item.id}-${item.kind}`} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
                <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border ${meta.className}`}>
                  <i aria-hidden="true" className={`${meta.icon} text-[13px]`} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-foreground">{item.employeeName}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {item.department} · {shortDayLabel(item.date, locale)}
                  </p>
                </div>
                <span className="shrink-0 text-right">
                  <span className="block text-[11px] font-semibold text-foreground">{$ui(meta.label)}</span>
                  <span className="block text-[10px] tabular-nums text-muted-foreground">{item.detail}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
});
