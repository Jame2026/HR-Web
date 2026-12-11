import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Employee } from "../../types";
import { formatDMY } from "../../exports";
import type { TimeRequestRowItem } from "./timeRequestViewUtils";

interface Props {
  formId: string; rows: TimeRequestRowItem[]; selectedEmployeeId: string; selectedEmployee: Employee | null;
  onBrowse: () => void; handleUpdateRowTime: (id: string, field: "newClockIn" | "newClockOut" | "remark", value: string) => void;
  handleRemoveRow: (id: string) => void; generalRemark: string; setGeneralRemark: (value: string) => void;
}

/**
 * Render draft correction rows and remarks; delegate edits to the form handlers.
 */
export function TimeRequestFormInfo({ formId, rows, selectedEmployeeId, selectedEmployee, onBrowse, handleUpdateRowTime, handleRemoveRow, generalRemark, setGeneralRemark }: Readonly<Props>) {
  const $ui = useAppUiText();
  return (
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-sm font-bold text-[#0077b6] dark:text-sky-400 uppercase tracking-wider">{$ui("TIME REQUEST INFO")}</h2>

              {/* Browse Button - Corarl HR Screenshot 2 & 3 */}
              <button
                type="button"
                disabled={!selectedEmployeeId || !selectedEmployee}
                onClick={onBrowse}
                title={!selectedEmployeeId || !selectedEmployee ? $ui("Please select an employee first") : $ui("Browse attendance logs")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-all shadow-2xs ${
                  !selectedEmployeeId || !selectedEmployee
                    ? "opacity-50 cursor-not-allowed text-muted-foreground border-border bg-muted"
                    : "text-[#0077b6] dark:text-sky-400 border-[#0077b6]/30 dark:border-sky-500/30 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                }`}
              >
                <i className="ri-add-circle-line text-sm" />
                <span>{$ui("Browse")}</span>
              </button>
            </div>

            {/* Table Container */}
            <div className="border border-border rounded-xl overflow-hidden mb-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted text-[11px] font-semibold text-foreground">
                      <th className="py-2.5 px-3 text-center w-12">{$ui("No.")}</th>
                      <th className="py-2.5 px-4 w-36">{$ui("Date")}</th>
                      <th className="py-2.5 px-4">{$ui("Schedules")}</th>
                      <th className="py-2.5 px-4">{$ui("Original Clock In-Out")}</th>
                      <th className="py-2.5 px-4 w-52">{$ui("New Clock In-Out")}</th>
                      <th className="py-2.5 px-4">{$ui("Remark")}</th>
                      <th className="py-2.5 px-3 text-center w-12">{$ui("Action")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-xs text-muted-foreground">
                          <i className="ri-inbox-line text-2xl mb-1 block opacity-50" />
                          <span>{$ui("No records found")}</span>
                        </td>
                      </tr>
                    ) : (
                      rows.map((r, idx) => {
                        const { dmy, day } = formatDMY(r.date);
                        return (
                          <tr key={r.id} className="hover:bg-accent">
                            <td className="py-3 px-3 text-center font-bold text-muted-foreground">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="font-bold text-foreground">{dmy}</span>
                              <span className="ml-1.5 px-1.5 py-0.2 rounded text-[10px] bg-muted text-foreground">
                                {day}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-foreground text-xs">
                              {r.schedule}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-medium text-foreground">
                              <span>
                                {r.originalClockIn && r.originalClockIn !== "N/A" ? r.originalClockIn : $ui("No Clock in")}
                                {" / "}
                                {r.originalClockOut && r.originalClockOut !== "N/A" ? r.originalClockOut : $ui("No Clock Out")}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="time"
                                  value={r.newClockIn}
                                  onChange={(e) => handleUpdateRowTime(r.id, "newClockIn", e.target.value)}
                                  className="w-20 px-2 py-1 bg-white border border-input rounded-md text-xs font-semibold text-foreground focus:outline-none focus:border-[#0077b6]"
                                />
                                <span className="text-muted-foreground">-</span>
                                <input
                                  type="time"
                                  value={r.newClockOut}
                                  onChange={(e) => handleUpdateRowTime(r.id, "newClockOut", e.target.value)}
                                  className="w-20 px-2 py-1 bg-white border border-input rounded-md text-xs font-semibold text-foreground focus:outline-none focus:border-[#0077b6]"
                                />
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="text"
                                value={r.remark}
                                onChange={(e) => handleUpdateRowTime(r.id, "remark", e.target.value)}
                                placeholder={$ui("Adjustment reason...")}
                                className="w-full px-2.5 py-1 bg-white border border-border rounded-md text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                              />
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveRow(r.id)}
                                className="p-1 text-muted-foreground hover:text-rose-600 transition-colors cursor-pointer"
                                title={$ui("Remove row")}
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
              <label htmlFor={`${formId}-remark`} className="text-xs font-semibold text-foreground pt-2">{$ui("Remark")}</label>
              <div className="sm:col-span-3">
                <textarea
                  id={`${formId}-remark`}
                  rows={3}
                  value={generalRemark}
                  onChange={(e) => setGeneralRemark(e.target.value)}
                  placeholder={$ui("Remark")}
                  className="w-full px-3 py-2 bg-white border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0077b6]"
                />
              </div>
            </div>
          </div>

  );
}
