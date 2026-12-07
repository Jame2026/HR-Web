import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeRosterRow } from "./types";

interface ScheduleMatrixNoSchedulesProps {
  unscheduledEmployees?: EmployeeRosterRow[];
  onNavigateToTemplates?: () => void;
}

export const ScheduleMatrixNoSchedules = memo(function ScheduleMatrixNoSchedules({
  unscheduledEmployees = [],
  onNavigateToTemplates,
}: ScheduleMatrixNoSchedulesProps) {
  const $ui = useAppUiText();

  if (unscheduledEmployees.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-sm">
        <div className="mx-auto max-w-md space-y-3">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-xl text-primary">
            <i className="ri-checkbox-circle-line" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-foreground">
            {$ui("All Employees Have Scheduled Rosters")}
          </h3>
          <p className="text-xs text-muted-foreground">
            {$ui("Every active employee is currently assigned to a weekly schedule template.")}
          </p>
          <button
            type="button"
            onClick={onNavigateToTemplates}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
          >
            <i className="ri-layout-grid-line" aria-hidden="true" />
            {$ui("Manage Schedule Templates")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground">
            {$ui("Unscheduled Staff (")}
            {unscheduledEmployees.length})
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {$ui("These employees are not yet assigned to any schedule template.")}
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateToTemplates}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
        >
          <i className="ri-layout-grid-line" aria-hidden="true" />
          {$ui("Manage Schedule Templates")}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-[#1B2A57] text-white">
              <th className="w-12 px-4 py-2.5 text-center text-[11px] font-semibold text-blue-100">
                {$ui("No.")}
              </th>
              <th className="px-4 py-2.5 text-[11px] font-semibold">{$ui("Employee")}</th>
              <th className="px-4 py-2.5 text-[11px] font-semibold">{$ui("Position")}</th>
              <th className="px-4 py-2.5 text-[11px] font-semibold">{$ui("Department")}</th>
              <th className="px-4 py-2.5 text-center text-[11px] font-semibold">{$ui("Status")}</th>
              <th className="px-4 py-2.5 text-right text-[11px] font-semibold">{$ui("Action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {unscheduledEmployees.map((emp, idx) => (
              <tr key={emp.id} className="transition-colors hover:bg-accent/60">
                <td className="px-4 py-2.5 text-center font-mono text-muted-foreground">{idx + 1}</td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    {emp.avatarUrl ? (
                      <img
                        src={emp.avatarUrl}
                        alt={emp.name}
                        className="size-7 shrink-0 rounded-full object-cover ring-1 ring-border"
                      />
                    ) : (
                      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                        {$ui(emp.name.slice(0, 2).toUpperCase())}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-foreground">{emp.name}</div>
                      {emp.displayId ? (
                        <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded border border-primary/20 bg-primary/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-primary">
                          <i className="ri-fingerprint-line text-[10px]" aria-hidden="true" />
                          <span className="truncate">{emp.displayId}</span>
                        </span>
                      ) : (
                        <div className="font-mono text-[10px] text-muted-foreground">{emp.employeeCode}</div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5 font-medium text-foreground">{emp.role}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{emp.department}</td>
                <td className="px-4 py-2.5 text-center">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {$ui("No Template")}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={onNavigateToTemplates}
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                  >
                    {$ui("Assign Template")}
                    <i className="ri-arrow-right-line text-[11px]" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
