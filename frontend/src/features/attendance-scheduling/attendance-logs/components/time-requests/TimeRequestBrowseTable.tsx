import type { Dispatch, SetStateAction } from "react";
import type { AttendanceRecord, Employee } from "../../types";
import { formatClockTimeString, getShiftDetailsForDate } from "./timeRequestViewUtils";

interface Props {
  employeeAttendanceLogs: AttendanceRecord[]; selectedEmployee: Employee | null;
  browseSelectedIds: Record<string, boolean>; setBrowseSelectedIds: Dispatch<SetStateAction<Record<string, boolean>>>;
  isAllBrowseSelected: boolean; handleToggleSelectAllBrowse: () => void;
}

export function TimeRequestBrowseTable({ employeeAttendanceLogs, selectedEmployee, browseSelectedIds, setBrowseSelectedIds, isAllBrowseSelected, handleToggleSelectAllBrowse }: Readonly<Props>) {
  return (
            <div className="border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-96 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">
                  <tr className="text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                    <th className="py-2.5 px-3 text-center w-10">
                      <input
                        type="checkbox"
                        checked={isAllBrowseSelected}
                        onChange={handleToggleSelectAllBrowse}
                        className="rounded text-[#0077b6] focus:ring-[#0077b6]"
                      />
                    </th>
                    <th className="py-2.5 px-3 text-center w-12">No.</th>
                    <th className="py-2.5 px-4 w-32">
                      <div className="flex items-center gap-1">
                        <span>Date</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4 w-44">
                      <div className="flex items-center gap-1">
                        <span>Employee</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4">
                      <div className="flex items-center gap-1">
                        <span>Schedules</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
                      </div>
                    </th>
                    <th className="py-2.5 px-4 w-36">
                      <div className="flex items-center gap-1">
                        <span>Clock In-Out</span>
                        <i className="ri-arrow-up-down-line text-[10px] text-gray-400" />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                  {employeeAttendanceLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-gray-400">
                        No attendance logs found for this date.
                      </td>
                    </tr>
                  ) : (
                    employeeAttendanceLogs.map((log, idx) => {
                      const d = new Date(log.date + "T00:00:00");
                      const formattedDateStr = d.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      });
                      const dayOfWeekStr = d.toLocaleDateString("en-US", { weekday: "short" });
                      const isChecked = Boolean(browseSelectedIds[log.id.toString()]);
                      const emp = (log.employees as Employee) || selectedEmployee;
                      const shiftInfo = getShiftDetailsForDate(log.date);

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
                              : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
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

                          <td className="py-3 px-3 text-center font-bold text-gray-400">
                            {idx + 1}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-bold text-gray-800 dark:text-slate-200">
                              {formattedDateStr}
                            </p>
                            <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 border border-gray-200 dark:border-slate-700">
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
                                  {(emp?.first_name?.[0] || "E").toUpperCase()}
                                </div>
                              )}
                              <div>
                                <p className="font-bold text-gray-800 dark:text-slate-100 leading-tight">
                                  {emp?.first_name} {emp?.last_name}
                                </p>
                                <p className="text-[10px] text-gray-400 leading-tight">{emp?.employee_code}</p>
                              </div>
                            </div>
                          </td>

                          {/* Schedules Column (Shift Name + Pills from Screenshot 3 & 4) */}
                          <td className="py-3 px-4">
                            <p className="font-medium text-gray-800 dark:text-slate-200 text-xs mb-1">
                              {shiftInfo.title}
                            </p>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {shiftInfo.badges.map((b) => (
                                <span
                                  key={`${b.label}-${b.color}`}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.color} text-white`}
                                >
                                  {b.label}
                                </span>
                              ))}
                            </div>
                          </td>

                          {/* Clock In-Out Column */}
                          <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-gray-700 dark:text-slate-300">
                            <p>
                              {log.clock_in || log.clock_out
                                ? `${formatClockTimeString(log.clock_in)} - ${formatClockTimeString(log.clock_out)}`
                                : "N/A - N/A"}
                            </p>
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
