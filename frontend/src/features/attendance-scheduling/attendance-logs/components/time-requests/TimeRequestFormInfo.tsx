import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Fragment, useMemo, useState } from "react";
import { confirmAction } from "@/shared/components/ui/confirmation";
import { EditTimeRequestPunchModal } from "./EditTimeRequestPunchModal";
import { formatRequestedPunch, getRequestedCheckInPreview } from "./timeRequestViewUtils";
import type { Employee, WorkLocation } from "../../types";
import { formatDMY } from "../../exports";
import type { TimeRequestRowItem } from "./timeRequestViewUtils";

interface Props {
  workLocations: WorkLocation[]; onSaveRow: (row: TimeRequestRowItem) => Promise<void>;
  formId: string; rows: TimeRequestRowItem[]; selectedEmployeeId: string; selectedEmployee: Employee | null;
  onBrowse: () => void; handleUpdateRowTime: (id: string, field: "newClockIn" | "newClockOut" | "remark", value: string) => void;
  handleRemoveRow: (id: string) => void; generalRemark: string; setGeneralRemark: (value: string) => void;
}

/**
 * Render draft correction rows and remarks; delegate edits to the form handlers.
 */
export function TimeRequestFormInfo({ workLocations, onSaveRow, formId, rows, selectedEmployeeId, selectedEmployee, onBrowse, handleRemoveRow, generalRemark, setGeneralRemark }: Readonly<Props>) {
  const $ui = useAppUiText();
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const editingRow = rows.find((row) => row.id === editingRowId);
  const sortedRows = useMemo(() => [...rows].sort((a, b) => a.date.split("T")[0].localeCompare(b.date.split("T")[0])), [rows]);
  return (
          <div>
            {editingRow && <EditTimeRequestPunchModal key={`${selectedEmployeeId}-${editingRow.id}`} row={editingRow} employee={selectedEmployee} workLocations={workLocations} onSave={onSaveRow} onClose={() => setEditingRowId(null)} />}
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
                      sortedRows.map((r, idx) => {
                        const { dmy, day } = formatDMY(r.date);
                        const checkInPreview = getRequestedCheckInPreview(r);
                        const punchRemarks = [
                          { label: "Clock In", value: r.newClockIn && r.clockInRemark?.trim() },
                          { label: "Clock Out", value: r.newClockOut && r.clockOutRemark?.trim() },
                        ].filter((item) => item.value);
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
                                {r.originalClockIn && r.originalClockIn !== "N/A" ? r.originalClockIn : "N/A"}
                                {" - "}
                                {r.originalClockOut && r.originalClockOut !== "N/A" ? r.originalClockOut : "N/A"}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span>{formatRequestedPunch(r.newClockIn)} - {formatRequestedPunch(r.newClockOut)}</span>
                                <button type="button" onClick={() => setEditingRowId(r.id)}
                                  aria-label={$ui("Edit requested times")} title={$ui("Edit requested times")}
                                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded text-[#3498db] transition-colors hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3498db]">
                                  <i className="ri-edit-box-line text-sm" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="space-y-1 text-xs">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {checkInPreview && (checkInPreview.status === "Late" ? (
                                    <span className="inline-flex items-center gap-1">
                                      <span className="bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">{$ui("Late")}</span>
                                      <span>: {checkInPreview.lateMinutes} {$ui("min")}</span>
                                    </span>
                                  ) : <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">{$ui("Present")}</span>)}
                                </div>
                                {(!r.newClockIn || r.newClockIn === "N/A") && (
                                  <div className="flex items-center gap-1">
                                    <span className="bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">{$ui("Error")}</span>
                                    <span>: {$ui("No Clock In")}</span>
                                  </div>
                                )}
                                {(!r.newClockOut || r.newClockOut === "N/A") && (
                                  <div className="flex items-center gap-1">
                                    <span className="bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">{$ui("Error")}</span>
                                    <span>: {$ui("No Clock Out")}</span>
                                  </div>
                                )}
                                {r.remark.trim() && <p className="whitespace-pre-wrap text-muted-foreground">{r.remark.trim()}</p>}
                                {punchRemarks.length > 0 && (
                                  <div className="grid grid-cols-[max-content_auto_minmax(0,1fr)] gap-x-2 gap-y-1 text-muted-foreground">
                                    {punchRemarks.map((item) => (
                                      <Fragment key={item.label}>
                                        <span>{$ui(item.label)}</span>
                                        <span>:</span>
                                        <span className="break-words whitespace-pre-wrap">{item.value}</span>
                                      </Fragment>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={async () => {
                                  const confirmed = await confirmAction({
                                    title: $ui("Remove row"),
                                    message: $ui("Remove the attendance date {{value0}} from this request?", { value0: dmy }),
                                    confirmLabel: $ui("Delete"),
                                    cancelLabel: $ui("Cancel"),
                                    tone: "danger",
                                  });
                                  if (confirmed) handleRemoveRow(r.id);
                                }}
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
