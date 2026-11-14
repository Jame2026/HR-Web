import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Dispatch, SetStateAction } from "react";
import type { ShiftTimeTableRow } from "./types";

interface Props {
  timeTable: ShiftTimeTableRow[];
  setTimeTable: Dispatch<SetStateAction<ShiftTimeTableRow[]>>;
  onAdd: () => void;
  onRemove: (id: string) => void;
}

export function ShiftTimeTable({ timeTable, setTimeTable, onAdd, onRemove }: Readonly<Props>) {
  const $ui = useAppUiText();
  return (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-border shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <i className="ri-time-line text-base text-primary dark:text-sky-400" />
              <span>{$ui("Time Table")}</span>
            </h3>
            <button
              type="button"
              onClick={onAdd}
              className="text-xs font-bold text-primary dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <i className="ri-add-circle-line" />
              <span>{$ui("Add Shift Window")}</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-border rounded-xl">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-muted text-muted-foreground font-bold border-b border-border">
                  <th className="py-2.5 px-3 w-10 text-center">{$ui("No.")}</th>
                  <th className="py-2.5 px-3">{$ui("Time In")}</th>
                  <th className="py-2.5 px-3">{$ui("Time Out")}</th>
                  <th className="py-2.5 px-3">{$ui("Allow Break Min")}</th>
                  <th className="py-2.5 px-3">{$ui("Total Work Hours")}</th>
                  <th className="py-2.5 px-3 w-12 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {timeTable.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-muted-foreground">{$ui("No records found")}</td>
                  </tr>
                ) : (
                  timeTable.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="py-2.5 px-3 text-center font-bold text-muted-foreground">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="time"
                          value={row.time_in}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTimeTable((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, time_in: val } : r))
                            );
                          }}
                          className="px-2 py-1 bg-muted border border-border rounded-lg text-xs font-semibold"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="time"
                          value={row.time_out}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTimeTable((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, time_out: val } : r))
                            );
                          }}
                          className="px-2 py-1 bg-muted border border-border rounded-lg text-xs font-semibold"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          value={row.break_minutes}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setTimeTable((prev) =>
                              prev.map((r) => (r.id === row.id ? { ...r, break_minutes: val } : r))
                            );
                          }}
                          className="w-20 px-2 py-1 bg-muted border border-border rounded-lg text-xs font-semibold"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          step="0.5"
                          value={row.total_work_hours}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setTimeTable((prev) =>
                              prev.map((r) =>
                                r.id === row.id ? { ...r, total_work_hours: val } : r
                              )
                            );
                          }}
                          className="w-20 px-2 py-1 bg-muted border border-border rounded-lg text-xs font-bold"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onRemove(row.id)}
                          className="text-muted-foreground hover:text-rose-500 cursor-pointer"
                        >
                          <i className="ri-delete-bin-line text-sm" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

  );
}
