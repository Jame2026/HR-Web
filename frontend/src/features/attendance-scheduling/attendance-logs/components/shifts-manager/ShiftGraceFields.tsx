interface Props {
  id: string; lateGrace: number; setLateGrace: (value: number) => void;
  earlyGrace: number; setEarlyGrace: (value: number) => void;
  lateCountMode: "from_start" | "after_grace"; setLateCountMode: (value: "from_start" | "after_grace") => void;
  deductLate: boolean; setDeductLate: (value: boolean) => void;
  deductEarly: boolean; setDeductEarly: (value: boolean) => void;
}

export function ShiftGraceFields({ id, lateGrace, setLateGrace, earlyGrace, setEarlyGrace, lateCountMode, setLateCountMode, deductLate, setDeductLate, deductEarly, setDeductEarly }: Readonly<Props>) {
  return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-gray-200/80 dark:border-slate-800 shadow-2xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-800">
            <h3 className="text-xs font-bold text-gray-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <i className="ri-timer-flash-line text-base text-[#253C7D] dark:text-sky-400" />
              <span>Late Hours Counting &amp; Grace Policy</span>
            </h3>
            <span className="text-[11px] font-semibold text-gray-400 dark:text-slate-500">
              Per-shift rules
            </span>
          </div>

          {/* Grace Tolerances */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-gray-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-gray-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor={`${id}-late`} className="text-xs font-bold text-gray-800 dark:text-slate-200 flex items-center gap-1.5">
                  <i className="ri-time-line text-emerald-600 dark:text-emerald-400" />
                  <span>Late Arrival Grace</span>
                </label>
                <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-800/60 px-2 py-0.5 rounded-md">
                  {lateGrace > 0 ? `${lateGrace}m forgiven` : "0m (No grace)"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id={`${id}-late`}
                  type="number"
                  min={0}
                  max={240}
                  value={lateGrace}
                  onChange={(e) => setLateGrace(Math.max(0, Number.parseInt(e.target.value, 10) || 0))}
                  className="w-24 px-3 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-bold text-gray-800 dark:text-slate-200 focus:outline-none focus:border-[#253C7D]"
                  placeholder="15"
                />
                <span className="text-xs text-gray-400">minutes</span>
                <div className="ml-auto flex items-center gap-1">
                  {[0, 5, 15, 30].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setLateGrace(mins)}
                      className={`px-2 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer ${
                        lateGrace === mins
                          ? "bg-[#253C7D] text-white border-[#253C7D]"
                          : "bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-gray-300"
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-gray-400 dark:text-slate-500">
                Arriving within {lateGrace}m is forgiven as on-time.
              </p>
            </div>

            <div className="bg-gray-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-gray-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor={`${id}-early`} className="text-xs font-bold text-gray-800 dark:text-slate-200 flex items-center gap-1.5">
                  <i className="ri-logout-box-r-line text-rose-500" />
                  <span>Early Departure</span>
                </label>
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${
                  earlyGrace === 0
                    ? "text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-200/60 dark:border-rose-800/60"
                    : "text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200/60 dark:border-indigo-800/60"
                }`}>
                  {earlyGrace === 0 ? "Strict - No forgiveness (0m)" : `${earlyGrace}m buffer`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id={`${id}-early`}
                  type="number"
                  min={0}
                  max={240}
                  value={earlyGrace}
                  onChange={(e) => setEarlyGrace(Math.max(0, Number.parseInt(e.target.value, 10) || 0))}
                  className="w-24 px-3 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-bold text-gray-800 dark:text-slate-200 focus:outline-none focus:border-[#253C7D]"
                  placeholder="0"
                />
                <span className="text-xs text-gray-400">minutes</span>
                <div className="ml-auto flex items-center gap-1">
                  {[0, 5, 10, 15].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setEarlyGrace(mins)}
                      className={`px-2 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer ${
                        earlyGrace === mins
                          ? "bg-[#253C7D] text-white border-[#253C7D]"
                          : "bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-gray-300"
                      }`}
                    >
                      {mins === 0 ? "0m (Strict)" : `${mins}m`}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-gray-400 dark:text-slate-500">
                Leaving before shift end is not forgiven and strictly counted.
              </p>
            </div>
          </div>

          {/* Late Counting Mode Selection */}
          <fieldset className="space-y-2">
            <legend className="block text-xs font-bold text-gray-700 dark:text-slate-300">
              Late Hours Calculation Mode
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={lateCountMode === "from_start"}
                onClick={() => setLateCountMode("from_start")}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  lateCountMode === "from_start"
                    ? "bg-blue-50/70 dark:bg-blue-950/30 border-[#253C7D] dark:border-blue-500 shadow-xs ring-1 ring-[#253C7D] dark:ring-blue-500"
                    : "bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-800 hover:border-gray-300"
                }`}
              >
                <div className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  lateCountMode === "from_start" ? "border-[#253C7D] dark:border-blue-400" : "border-gray-300"
                }`}>
                  {lateCountMode === "from_start" && (
                    <div className="w-2 h-2 rounded-full bg-[#253C7D] dark:bg-blue-400" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-900 dark:text-slate-100">
                      From Shift Start
                    </span>
                    <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-100/70 dark:bg-blue-950/70 px-1.5 py-0.2 rounded">
                      Standard
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
                    Count all minutes past start time once grace period is exceeded.
                  </p>
                </div>
              </button>

              <button
                type="button"
                aria-pressed={lateCountMode === "after_grace"}
                onClick={() => setLateCountMode("after_grace")}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  lateCountMode === "after_grace"
                    ? "bg-blue-50/70 dark:bg-blue-950/30 border-[#253C7D] dark:border-blue-500 shadow-xs ring-1 ring-[#253C7D] dark:ring-blue-500"
                    : "bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-800 hover:border-gray-300"
                }`}
              >
                <div className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  lateCountMode === "after_grace" ? "border-[#253C7D] dark:border-blue-400" : "border-gray-300"
                }`}>
                  {lateCountMode === "after_grace" && (
                    <div className="w-2 h-2 rounded-full bg-[#253C7D] dark:bg-blue-400" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-900 dark:text-slate-100">
                      After Grace Time
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/70 px-1.5 py-0.2 rounded">
                      Grace Deducted
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
                    Count only minutes exceeding the grace period.
                  </p>
                </div>
              </button>
            </div>
          </fieldset>

          {/* Deductions from Worked Hours */}
          <div className="pt-2 border-t border-gray-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={deductLate}
                onChange={(e) => setDeductLate(e.target.checked)}
                className="rounded border-gray-300 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
              />
              <span>Deduct late arrival from daily worked hours</span>
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={deductEarly}
                onChange={(e) => setDeductEarly(e.target.checked)}
                className="rounded border-gray-300 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
              />
              <span>Deduct early leave from daily worked hours</span>
            </label>
          </div>
        </div>

  );
}
