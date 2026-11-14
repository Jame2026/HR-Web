import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Link } from "react-router-dom";
import type { EmployeeSummaryItem } from "../types";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName, getAttendanceEmployeeInitials } from "../utils/employeeNameUtils";

interface ScorecardTabProps {
  filteredSummary: EmployeeSummaryItem[];
}

export const ScorecardTab = memo(function ScorecardTab({
  filteredSummary,
}: ScorecardTabProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-3xl border border-border shadow-2xs overflow-hidden">
      <div className="p-5 border-b border-border flex items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <i className="ri-pie-chart-line text-primary" />{$ui("Employee Attendance Performance & Ratings")}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Aggregate metrics, on-time percentage, total logged hours, and tardiness records")}</p>
        </div>
        <span className="text-xs font-bold text-muted-foreground bg-muted px-3 py-1.5 rounded-xl border border-border">
          {filteredSummary.length}{$ui("Employees Analyzed")}</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              <th className="px-5 py-3.5">{$ui("Employee")}</th>
              <th className="px-5 py-3.5">{$ui("Department")}</th>
              <th className="px-5 py-3.5 text-center">{$ui("Days Logged")}</th>
              <th className="px-5 py-3.5 text-center">{$ui("Present")}</th>
              <th className="px-5 py-3.5 text-center">{$ui("Late")}</th>
              <th className="px-5 py-3.5 text-center">{$ui("Absent")}</th>
              <th className="px-5 py-3.5 text-center">{$ui("Total Hours")}</th>
              <th className="px-5 py-3.5">{$ui("Total Lost Late Time")}</th>
              <th className="px-5 py-3.5">{$ui("Attendance Score")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredSummary.map((emp) => {
              const rate = emp.attendanceRate;

              return (
                <tr key={emp.id} className="hover:bg-accent transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-[#17254E] text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden shadow-xs">
                        {emp.avatar_url ? (
                          <img src={emp.avatar_url} alt={getAttendanceEmployeeName(emp)} className="w-full h-full object-cover" />
                        ) : (
                          <span>{getAttendanceEmployeeInitials(emp)}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex flex-col justify-center">
                        <Link
                          to={`/employees/${emp.id}`}
                          className="font-bold text-foreground hover:text-primary transition-colors text-sm leading-tight block truncate hover:underline"
                        >
                          {getAttendanceEmployeeName(emp)}
                        </Link>
                        {emp.biometric_user_id && (
                          <div className="mt-1">
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-muted text-foreground dark:bg-slate-800 dark:text-slate-300 border border-border shrink-0"
                              title={$ui("BU Biometric ID: {{value0}}", { value0: (emp.biometric_user_id) })}
                            >
                              <i className="ri-fingerprint-line text-[10.5px] text-primary dark:text-sky-400" />
                              <span>{formatBiometricId(emp.biometric_user_id, emp.branches?.name)}</span>
                            </span>
                          </div>
                        )}
                        <p className="text-[11px] text-muted-foreground mt-0.5">{emp.role}</p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="font-semibold text-foreground bg-muted px-2.5 py-0.5 rounded-full text-[11px]">
                      {emp.department}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-center font-bold text-foreground">{emp.totalDays}</td>

                  <td className="px-5 py-3.5 text-center">
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                      {emp.present}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-center">
                    <span
                      className={`font-bold px-2 py-0.5 rounded-md ${
                        emp.late > 0 ? "text-amber-700 bg-amber-50" : "text-muted-foreground"
                      }`}
                    >
                      {emp.late}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-center">
                    <span
                      className={`font-bold px-2 py-0.5 rounded-md ${
                        emp.absent > 0 ? "text-rose-700 bg-rose-50" : "text-muted-foreground"
                      }`}
                    >
                      {emp.absent}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-center font-bold text-primary">{emp.totalHours}h</td>

                  <td className="px-5 py-3.5 whitespace-nowrap text-foreground">
                    {emp.totalLateMinutes > 0 ? (
                      <span className="text-amber-600 font-semibold">
                        {Math.floor(emp.totalLateMinutes / 60)}h {emp.totalLateMinutes % 60}m
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>

                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all rounded-full ${
                            rate >= 90 ? "bg-emerald-500" : rate >= 75 ? "bg-amber-500" : "bg-rose-500"
                          }`}
                          style={{ width: `${rate}%` }}
                        />
                      </div>
                      <span className="font-bold text-foreground text-xs">{rate}%</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});
