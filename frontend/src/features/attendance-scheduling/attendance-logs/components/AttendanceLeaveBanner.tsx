import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import type { LeaveDayEntry } from "../services/attendanceLeaveService";
import type { Employee } from "../types";

interface AttendanceLeaveBannerProps {
  /** Employees on leave today, already scoped to what the caller may see. */
  onLeave: LeaveDayEntry[];
  employees: Employee[];
  className?: string;
}

/**
 * Shows the caller's own leave first (so they know why their row is highlighted),
 * then a compact count of everyone else. Pending leave is labelled as such rather
 * than presented as final. Colour is fixed (light blue) rather than the leave
 * type's own colour so the banner always reads as a neutral notice.
 */
export const AttendanceLeaveBanner = memo(function AttendanceLeaveBanner({
  onLeave,
  employees,
  className = "",
}: AttendanceLeaveBannerProps) {
  const $ui = useAppUiText();

  const { mine, others } = useMemo(() => {
    const byId = new Map(employees.map((employee) => [employee.id, employee]));
    const nameOf = (employeeId: string) => {
      const employee = byId.get(employeeId);
      if (!employee) return $ui("A team member");
      return employee.display_name || employee.full_name
        || `${employee.first_name || ""} ${employee.last_name || ""}`.trim()
        || employee.employee_code || $ui("A team member");
    };
    const selfId = employees.length === 1 ? employees[0]?.id : undefined;
    return {
      mine: onLeave.find((day) => day.employeeId === selfId) ?? null,
      others: onLeave
        .filter((day) => day.employeeId !== selfId)
        .map((day) => ({ ...day, name: nameOf(day.employeeId) })),
    };
  }, [onLeave, employees, $ui]);

  if (!onLeave.length) return null;

  const approvedCount = onLeave.filter((day) => day.status === "approved").length;
  const pendingCount = onLeave.length - approvedCount;

  return (
    <section
      aria-label={$ui("On leave today")}
      className={`mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-slate-500 shadow-2xs dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-slate-400 ${className}`}
    >
      <span className="inline-flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-300">
        <i className="ri-calendar-event-line" aria-hidden="true" />
        <span>{$ui("On leave today")}</span>
      </span>

      {mine && (
        <span className="font-medium text-slate-700 dark:text-slate-300">
          {mine.status === "approved"
            ? $ui("You are on {{value0}} today.", { value0: mine.typeName })
            : $ui("Your {{value0}} is pending today.", { value0: mine.typeName })}
        </span>
      )}

      {others.length > 0 && (
        <span className="text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-sky-700 tabular-nums dark:text-sky-300">{others.length}</span>
          {" "}
          {$ui(others.length === 1 ? "other person on leave" : "others on leave")}
          {": "}
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {others.slice(0, 4).map((day) => day.name).join(", ")}
            {others.length > 4 ? $ui(" and {{value0}} more", { value0: others.length - 4 }) : ""}
          </span>
        </span>
      )}

      {pendingCount > 0 && (
        <span className="ml-auto rounded-md border border-dashed border-warning/60 px-2 py-0.5 text-[11px] font-medium text-warning">
          {$ui(pendingCount === 1 ? "{{value0}} pending approval" : "{{value0}} pending approvals", { value0: pendingCount })}
        </span>
      )}
    </section>
  );
});
