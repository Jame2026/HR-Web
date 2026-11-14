import type { Dispatch, SetStateAction } from "react";
import type { ShiftTimeTableRow } from "./types";

interface Props {
  timeTable: ShiftTimeTableRow[];
  setTimeTable: Dispatch<SetStateAction<ShiftTimeTableRow[]>>;
  onAdd: () => void;
  onRemove: (id: string) => void;
}

export function ShiftTimeTable({ timeTable, setTimeTable, onAdd, onRemove }: Readonly<Props>) {
  return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-gray-200/80 dark:border-slate-800 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-800">
            <h3 className="text-xs font-bold text-gray-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <i className="ri-time-line text-base text-[#253C7D] dark:text-sky-400" />
              <span>Time Table</span>
            </h3>
            <button
              type="button"
              onClick={onAdd}
              className="text-xs font-bold text-[#253C7D] dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <i className="ri-add-circle-line" />
              <span>Add Shift Window</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-gray-200/80 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-gray-50/80 dark:bg-slate-800/60 text-gray-500 dark:text-slate-400 font-bold border-b border-gray-200/80 dark:border-slate-800">
                  <th className="py-2.5 px-3 w-10 text-center">No.</th>
                  <th className="py-2.5 px-3">Time In</th>
                  <th className="py-2.5 px-3">Time Out</th>
                  <th className="py-2.5 px-3">Allow Break Min</th>
                  <th className="py-2.5 px-3">Total Work Hours</th>
                  <th className="py-2.5 px-3 w-12 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {timeTable.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-gray-400">
                      No records found
                    </td>
                  </tr>
                ) : (
                  timeTable.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="py-2.5 px-3 text-center font-bold text-gray-400">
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
                          className="px-2 py-1 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-semibold"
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
                          className="px-2 py-1 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-semibold"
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
                          className="w-20 px-2 py-1 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-semibold"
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
                          className="w-20 px-2 py-1 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-bold"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onRemove(row.id)}
                          className="text-gray-400 hover:text-rose-500 cursor-pointer"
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
