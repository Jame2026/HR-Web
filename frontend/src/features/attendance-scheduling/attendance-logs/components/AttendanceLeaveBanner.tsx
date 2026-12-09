import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import { safeLeaveColor, withAlpha, readableTextOn } from "@/features/leave-holidays/leave/utils/leaveTypeStyle";
import type { LeaveDayEntry } from "../services/attendanceLeaveService";
import type { Employee } from "../types";

interface AttendanceLeaveBannerProps {
  /** Employees on leave today, already scoped to what the caller may see. */
  onLeave: LeaveDayEntry[];
  employees: Employee[];
  className?: string;
}

/**
 * "On leave today" strip above the attendance table.
 *
 * Shows the caller's own leave first (so they know why their row is highlighted),
 * then a compact count of everyone else. Pending leave is labelled as such rather
 * than presented as final.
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
      className={`mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border px-4 py-2.5 text-xs shadow-2xs ${className}`}
      style={
        mine
          ? { backgroundColor: withAlpha(safeLeaveColor(mine.color), 0.1), borderColor: safeLeaveColor(mine.color) }
          : { backgroundColor: "rgb(var(--muted))", borderColor: "rgb(var(--border))" }
      }
    >
      <span
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold"
        style={
          mine
            ? {
              backgroundColor: safeLeaveColor(mine.color),
              color: readableTextOn(safeLeaveColor(mine.color)),
            }
            : undefined
        }
      >
        <i className="ri-calendar-event-line" aria-hidden="true" />
        <span>{$ui("On leave today")}</span>
      </span>

      {mine && (
        <span className="font-medium text-foreground">
          {mine.status === "approved"
            ? $ui("You are on {{value0}} today.", { value0: mine.typeName })
            : $ui("Your {{value0}} is pending today.", { value0: mine.typeName })}
        </span>
      )}

      {others.length > 0 && (
        <span className="text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{others.length}</span>
          {" "}
          {$ui(others.length === 1 ? "other person on leave" : "others on leave")}
          {": "}
          <span className="font-medium text-foreground">
            {others.slice(0, 4).map((day) => day.name).join(", ")}
            {others.length > 4 ? $ui(" and {{value0}} more", { value0: others.length - 4 }) : ""}
          </span>
        </span>
      )}

      {pendingCount > 0 && (
        <span className="ml-auto rounded-md border border-dashed border-warning/60 px-2 py-0.5 text-[11px] font-medium text-warning">
          {$ui(pendingCount === 1 ? "{{value0}} pending approval" : "{{value0}} pending approval", { value0: pendingCount })}
        </span>
      )}
    </section>
  );
});
