import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
  return (
    <>
        {/* Schedule & Late Arrival Manager Controls */}
        {logType === "in" && liveEvaluation && (
          <div>
            <div className="block text-xs font-bold text-foreground mb-1.5">{$ui("Work & Late Status")}</div>
            <div className="w-full bg-muted p-4 rounded-xl border border-border space-y-3 shadow-2xs">
              <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground font-semibold">{$ui("Start:")}</span>
                  <input
                    type="time"
                    value={workStartTime}
                    onChange={(e) => setWorkStartTime?.(e.target.value)}
                    className="px-2 py-1 bg-white border border-border rounded-lg font-bold text-foreground text-xs focus:outline-none"
                    title={$ui("Configured shift start time")}
                  />
                  <span className="text-[11px] text-muted-foreground">
                    ({graceMinutes}{$ui("m grace · on-time until")}{" "}{$ui(formatGraceTime(workStartTime, graceMinutes))})
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-border flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">{$ui("Evaluation:")}</span>
                  {liveEvaluation.effectiveStatus === "ontime" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />{$ui("On Time")}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      <i className="ri-time-line text-xs" />{" "}{$ui("Late Arrival (")}{liveEvaluation.effectiveLateMinutes}m)
                    </span>
                  )}
                </div>

                <div className="inline-flex bg-muted p-0.5 rounded-xl text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setStatusMode?.("auto")}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      statusMode === "auto"
                        ? "bg-white text-primary dark:text-sky-400 shadow-2xs"
                        : "text-muted-foreground"
                    }`}
                  >{$ui("Auto")}</button>
                  <button
                    type="button"
                    onClick={() => setStatusMode?.("ontime")}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      statusMode === "ontime"
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "text-muted-foreground"
                    }`}
                  >{$ui("On Time")}</button>
                  <button
                    type="button"
                    onClick={() => setStatusMode?.("late")}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      statusMode === "late"
                        ? "bg-amber-600 text-white shadow-2xs"
                        : "text-muted-foreground"
                    }`}
                  >{$ui("Late")}</button>
                </div>
              </div>
            </div>
          </div>
        )}

    </>
  );
}
