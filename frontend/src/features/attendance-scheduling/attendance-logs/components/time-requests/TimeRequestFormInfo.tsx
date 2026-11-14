import type { Employee } from "../../types";
import { formatDMY } from "../../exports";
import type { TimeRequestRowItem } from "./timeRequestViewUtils";

interface Props {
  formId: string; rows: TimeRequestRowItem[]; selectedEmployeeId: string; selectedEmployee: Employee | null;
  onBrowse: () => void; handleUpdateRowTime: (id: string, field: "newClockIn" | "newClockOut" | "remark", value: string) => void;
  handleRemoveRow: (id: string) => void; generalRemark: string; setGeneralRemark: (value: string) => void;
}

export function TimeRequestFormInfo({ formId, rows, selectedEmployeeId, selectedEmployee, onBrowse, handleUpdateRowTime, handleRemoveRow, generalRemark, setGeneralRemark }: Readonly<Props>) {
  return (
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">
                TIME REQUEST INFO
              </h2>

              {/* Browse Button - Corarl HR Screenshot 2 & 3 */}
              <button
                type="button"
                disabled={!selectedEmployeeId || !selectedEmployee}
                onClick={onBrowse}
                title={!selectedEmployeeId || !selectedEmployee ? "Please select an employee first" : "Browse attendance logs"}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-all shadow-2xs ${
                  !selectedEmployeeId || !selectedEmployee
                    ? "opacity-50 cursor-not-allowed text-gray-400 dark:text-slate-500 border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/40"
                    : "text-[#0077b6] dark:text-sky-400 border-[#0077b6]/30 dark:border-sky-500/30 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                }`}
              >
                <i className="ri-add-circle-line text-sm" />
                <span>Browse</span>
              </button>
            </div>

            {/* Table Container */}
            <div className="border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden mb-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-800/60 text-[11px] font-semibold text-gray-600 dark:text-slate-300">
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-4 w-36">Date</th>
                      <th className="py-2.5 px-4">Schedules</th>
                      <th className="py-2.5 px-4">Original Clock In-Out</th>
                      <th className="py-2.5 px-4 w-52">New Clock In-Out</th>
                      <th className="py-2.5 px-4">Remark</th>
                      <th className="py-2.5 px-3 text-center w-12">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-xs text-gray-400 dark:text-slate-500">
                          <i className="ri-inbox-line text-2xl mb-1 block opacity-50" />
                          <span>No records found</span>
                        </td>
                      </tr>
                    ) : (
                      rows.map((r, idx) => {
                        const { dmy, day } = formatDMY(r.date);
                        return (
                          <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-3 text-center font-bold text-gray-400">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="font-bold text-gray-800 dark:text-slate-200">{dmy}</span>
                              <span className="ml-1.5 px-1.5 py-0.2 rounded text-[10px] bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400">
                                {day}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-gray-600 dark:text-slate-400 text-xs">
                              {r.schedule}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-medium text-gray-700 dark:text-slate-300">
                              {r.originalClockIn !== "N/A" || r.originalClockOut !== "N/A" ? (
                                <span>{r.originalClockIn} - {r.originalClockOut}</span>
                              ) : (
                                <span className="text-gray-400 italic">No punch logged</span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="time"
                                  value={r.newClockIn}
                                  onChange={(e) => handleUpdateRowTime(r.id, "newClockIn", e.target.value)}
                                  className="w-20 px-2 py-1 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-md text-xs font-semibold text-gray-800 dark:text-slate-100 focus:outline-none focus:border-[#0077b6]"
                                />
                                <span className="text-gray-400">-</span>
                                <input
                                  type="time"
                                  value={r.newClockOut}
                                  onChange={(e) => handleUpdateRowTime(r.id, "newClockOut", e.target.value)}
                                  className="w-20 px-2 py-1 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 rounded-md text-xs font-semibold text-gray-800 dark:text-slate-100 focus:outline-none focus:border-[#0077b6]"
                                />
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="text"
                                value={r.remark}
                                onChange={(e) => handleUpdateRowTime(r.id, "remark", e.target.value)}
                                placeholder="Adjustment reason..."
                                className="w-full px-2.5 py-1 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-md text-xs text-gray-800 dark:text-slate-200 placeholder:text-gray-400 focus:outline-none"
                              />
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(r.id)}
                                className="p-1 text-gray-400 hover:text-rose-600 transition-colors cursor-pointer"
                                title="Remove row"
                              >
                                <i className="ri-delete-bin-line text-sm" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* General Remark Textarea */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-start">
              <label htmlFor={`${formId}-remark`} className="text-xs font-semibold text-gray-700 dark:text-slate-300 pt-2">
                Remark
              </label>
              <div className="sm:col-span-3">
                <textarea
                  id={`${formId}-remark`}
                  rows={3}
                  value={generalRemark}
                  onChange={(e) => setGeneralRemark(e.target.value)}
                  placeholder="Remark"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-800 dark:text-slate-100 placeholder:text-gray-400 focus:outline-none focus:border-[#0077b6]"
                />
              </div>
            </div>
          </div>

  );
}
