import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Dispatch, SetStateAction } from "react";
import type { AttendanceRecord, Employee } from "../../types";
import { formatClockTimeString, getShiftDetailsForDate } from "./timeRequestViewUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { formatDMY } from "../../exports";
import { TimeRequestBrowseStatus } from "./TimeRequestBrowseStatus";
import type { TimeRequestSchedule } from "./timeRequestViewUtils";

interface Props {
  employeeAttendanceLogs: AttendanceRecord[]; selectedEmployee: Employee | null;
  browseSelectedIds: Record<string, boolean>; setBrowseSelectedIds: Dispatch<SetStateAction<Record<string, boolean>>>;
  isAllBrowseSelected: boolean; handleToggleSelectAllBrowse: () => void;
}

/**
 * Show selectable attendance dates with original punches and resolved schedules.
 */
export function TimeRequestBrowseTable({ employeeAttendanceLogs, selectedEmployee, browseSelectedIds, setBrowseSelectedIds, isAllBrowseSelected, handleToggleSelectAllBrowse }: Readonly<Props>) {
  const $ui = useAppUiText();
  return (
            <div className="border border-border rounded-xl overflow-hidden max-h-96 overflow-y-auto">
              <table className="w-full min-w-[980px] table-fixed text-left border-collapse text-xs">
                <colgroup>
                  <col className="w-10" />
                  <col className="w-12" />
                  <col className="w-28" />
                  <col />
                  <col />
                  <col />
                  <col className="w-72" />
                </colgroup>
                <thead className="sticky top-0 z-10 bg-muted border-b border-border">
                  <tr className="text-[11px] font-semibold text-foreground">
                    <th className="py-2.5 px-3 text-center w-10">
                      <input
                        type="checkbox"
                        checked={isAllBrowseSelected}
                        onChange={handleToggleSelectAllBrowse}
                        className="rounded text-[#0077b6] focus:ring-[#0077b6]"
                      />
                    </th>
                    <th className="py-2.5 px-3 text-center w-12">{$ui("No.")}</th>
                    <th className="py-2.5 px-4">
                      <div className="flex items-center gap-1">
                        <span>{$ui("Date")}</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4">
                      <div className="flex items-center gap-1">
                        <span>{$ui("Employee")}</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4">
                      <div className="flex items-center gap-1">
                        <span>{$ui("Schedules")}</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4">
                      <div className="flex items-center gap-1">
                        <span>{$ui("Clock In-Out")}</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-muted-foreground" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4">{$ui("Status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {employeeAttendanceLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-muted-foreground">{$ui("No attendance logs found for this date.")}</td>
                    </tr>
                  ) : (
                    employeeAttendanceLogs.map((log, idx) => {
                      const d = new Date(log.date + "T00:00:00");
                      const formattedDateStr = formatDMY(log.date).dmy;
                      const dayOfWeekStr = d.toLocaleDateString(getUiLocale("en-US"), { weekday: "short" });
                      const isChecked = Boolean(browseSelectedIds[log.id.toString()]);
                      const emp = (log.employees as Employee) || selectedEmployee;
                      const browseLog = log as AttendanceRecord & { shift_info?: ReturnType<typeof getShiftDetailsForDate>; browse_schedule?: TimeRequestSchedule };
                      const shiftInfo = browseLog.shift_info || getShiftDetailsForDate(log.date);

                      return (
                        <tr
                          key={log.id}
                          onClick={() =>
                            setBrowseSelectedIds((prev) => ({
                              ...prev,
                              [log.id.toString()]: !prev[log.id.toString()],
                            }))
                          }
                          className={`cursor-pointer transition-colors ${
                            isChecked
                              ? "bg-blue-50/70 dark:bg-blue-950/40"
                              : "hover:bg-accent"
                          }`}
                        >
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                e.stopPropagation();
                                setBrowseSelectedIds((prev) => ({
                                  ...prev,
                                  [log.id.toString()]: e.target.checked,
                                }));
                              }}
                              className="rounded text-[#0077b6] focus:ring-[#0077b6]"
                            />
                          </td>

                          <td className="py-3 px-3 text-center font-bold text-muted-foreground">
                            {idx + 1}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-bold text-foreground">
                              {formattedDateStr}
                            </p>
                            <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium bg-muted text-foreground border border-border">
                              {dayOfWeekStr}
                            </span>
                          </td>

                          {/* Employee Column (Avatar + Name + Code) */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              {emp?.avatar_url ? (
                                <img src={emp.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover" />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-[#0077b6]/10 text-[#0077b6] flex items-center justify-center font-bold text-[10px]">
                                  {$ui((emp?.first_name?.[0] || "E").toUpperCase())}
                                </div>
                              )}
                              <div>
                                <p className="font-bold text-foreground leading-tight">
                                  {formatKhmerFullName(emp)}
                                </p>
                                <p className="text-[10px] text-muted-foreground leading-tight">{emp?.employee_code}</p>
                              </div>
                            </div>
                          </td>

                          {/* Schedules Column (Shift Name + Pills from Screenshot 3 & 4) */}
                          <td className="py-3 px-4">
                            <p className="font-medium text-foreground text-xs mb-1">
                              {shiftInfo.title}
                            </p>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {shiftInfo.badges.map((b) => (
                                <span
                                  key={`${b.label}-${b.color}`}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.color} text-white`}
                                >
                                  {$ui(b.label)}
                                </span>
                              ))}
                            </div>
                          </td>

                          {/* Clock In-Out Column */}
                          <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-foreground">
                            <p>
                              {log.clock_in || log.clock_out
                                ? $ui("{{value0}} - {{value1}}", { value0: (formatClockTimeString(log.clock_in)), value1: (formatClockTimeString(log.clock_out)) })
                                : "N/A - N/A"}
                            </p>
                          </td>

                          {/* Status Column: same rules as Attendance Logs */}
                          <td className="py-3 px-4">
                            <TimeRequestBrowseStatus log={log} schedule={browseLog.browse_schedule} hours={shiftInfo.hours} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

  );
}
