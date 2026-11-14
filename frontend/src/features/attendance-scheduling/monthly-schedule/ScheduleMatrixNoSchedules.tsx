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
      <div className="bg-white border border-border rounded-xl p-8 text-center shadow-xs">
        <div className="max-w-md mx-auto space-y-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto text-xl">
            <i className="ri-checkbox-circle-line" />
          </div>
          <h3 className="text-base font-bold text-foreground">{$ui("All Employees Have Scheduled Rosters")}</h3>
          <p className="text-xs text-muted-foreground">{$ui("Every active employee is currently assigned to a weekly schedule template.")}</p>
          <button
            type="button"
            onClick={onNavigateToTemplates}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer"
          >
            <i className="ri-layout-grid-line" />{$ui("Manage Schedule Templates")}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-border rounded-xl shadow-xs overflow-hidden">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground">{$ui("Unscheduled Staff (")}{unscheduledEmployees.length})
          </h3>
          <p className="text-xs text-muted-foreground">{$ui("These employees are not yet assigned to any schedule template.")}</p>
        </div>
        <button
          type="button"
          onClick={onNavigateToTemplates}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2563EB] hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer"
        >
          <i className="ri-layout-grid-line" />{$ui("Manage Schedule Templates")}</button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-muted text-muted-foreground font-bold border-b border-border">
              <th className="py-2.5 px-4 w-12 text-center">{$ui("No.")}</th>
              <th className="py-2.5 px-4">{$ui("Employee")}</th>
              <th className="py-2.5 px-4">{$ui("Position")}</th>
              <th className="py-2.5 px-4">{$ui("Department")}</th>
              <th className="py-2.5 px-4 text-center">{$ui("Status")}</th>
              <th className="py-2.5 px-4 text-right">{$ui("Action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {unscheduledEmployees.map((emp, idx) => (
              <tr key={emp.id} className="hover:bg-accent transition-colors">
                <td className="py-2.5 px-4 text-center text-muted-foreground font-mono">{idx + 1}</td>
                <td className="py-2.5 px-4">
                  <div className="flex items-center gap-2.5">
                    {emp.avatarUrl ? (
                      <img
                        src={emp.avatarUrl}
                        alt={emp.name}
                        className="w-7 h-7 rounded-full object-cover border border-border"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center">
                        {emp.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="font-semibold text-foreground">{emp.name}</div>
                      {emp.displayId ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-primary/10 text-primary border border-primary/20 shrink-0 mt-0.5">
                          <i className="ri-fingerprint-line text-[10px]" />
                          <span>{emp.displayId}</span>
                        </span>
                      ) : (
                        <div className="text-[10px] text-muted-foreground font-mono">{emp.employeeCode}</div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-2.5 px-4 font-medium text-foreground">{emp.role}</td>
                <td className="py-2.5 px-4 text-muted-foreground">{emp.department}</td>
                <td className="py-2.5 px-4 text-center">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-muted text-foreground">{$ui("No Template")}</span>
                </td>
                <td className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={onNavigateToTemplates}
                    className="text-xs text-blue-600 hover:text-blue-800 font-bold hover:underline cursor-pointer"
                  >{$ui("Assign Template &rarr;")}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
