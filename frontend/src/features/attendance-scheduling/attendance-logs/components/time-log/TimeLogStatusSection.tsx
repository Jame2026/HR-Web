interface Props {
  logType: "in" | "out";
  liveEvaluation?: { isLate: boolean; calcLateMin: number; effectiveStatus: "ontime" | "late"; effectiveLateMinutes: number };
  workStartTime: string; setWorkStartTime?: (value: string) => void;
  graceMinutes: number; statusMode: "auto" | "ontime" | "late";
  setStatusMode?: (mode: "auto" | "ontime" | "late") => void;
}

function formatGraceTime(start: string = "09:00", grace: number = 15): string {
  const [h, m] = start.split(":").map(Number);
  const total = (Number.isNaN(h) ? 9 : h) * 60 + (Number.isNaN(m) ? 0 : m) + grace;
  const gh = Math.floor(total / 60) % 24, gm = total % 60;
  return `${gh % 12 || 12}:${String(gm).padStart(2, "0")} ${gh >= 12 ? "PM" : "AM"}`;
}

export function TimeLogStatusSection({ logType, liveEvaluation, workStartTime, setWorkStartTime, graceMinutes, statusMode, setStatusMode }: Readonly<Props>) {
  return (
    <>
        {/* Schedule & Late Arrival Manager Controls */}
        {logType === "in" && liveEvaluation && (
          <div>
            <div className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1.5">
              Work &amp; Late Status
            </div>
            <div className="w-full bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-gray-200 dark:border-slate-700 space-y-3 shadow-2xs">
              <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-gray-500 dark:text-slate-400 font-semibold">Start:</span>
                  <input
                    type="time"
                    value={workStartTime}
                    onChange={(e) => setWorkStartTime?.(e.target.value)}
                    className="px-2 py-1 bg-white dark:bg-slate-700 border border-gray-200 dark:border-slate-600 rounded-lg font-bold text-gray-900 dark:text-slate-100 text-xs focus:outline-none"
                    title="Configured shift start time"
                  />
                  <span className="text-[11px] text-gray-400">
                    ({graceMinutes}m grace · on-time until {formatGraceTime(workStartTime, graceMinutes)})
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-gray-200 dark:border-slate-700 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Evaluation:</span>
                  {liveEvaluation.effectiveStatus === "ontime" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> On Time
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      <i className="ri-time-line text-xs" /> Late Arrival ({liveEvaluation.effectiveLateMinutes}m)
                    </span>
                  )}
                </div>

                <div className="inline-flex bg-gray-200 dark:bg-slate-700 p-0.5 rounded-xl text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setStatusMode?.("auto")}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      statusMode === "auto"
                        ? "bg-white dark:bg-slate-800 text-[#253C7D] dark:text-sky-400 shadow-2xs"
                        : "text-gray-500"
                    }`}
                  >
                    Auto
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusMode?.("ontime")}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      statusMode === "ontime"
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "text-gray-500"
                    }`}
                  >
                    On Time
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusMode?.("late")}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      statusMode === "late"
                        ? "bg-amber-600 text-white shadow-2xs"
                        : "text-gray-500"
                    }`}
                  >
                    Late
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

    </>
  );
}
