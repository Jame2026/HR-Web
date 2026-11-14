import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BranchScheduleData } from "./types";

interface Props {
  branch: BranchScheduleData;
}

export const WorkingHoursSessionWindows = memo(function WorkingHoursSessionWindows({ branch }: Props) {
  const $ui = useAppUiText();
  const is4Punch = branch.is_four_punch_enabled ?? true;

  const is24hIn =
    (!branch.morning_check_in_start || branch.morning_check_in_start.slice(0, 5) === "00:00") &&
    (!branch.morning_check_in_end || branch.morning_check_in_end.slice(0, 5) === "23:59");

  const is24hOut =
    (!branch.afternoon_check_out_start || branch.afternoon_check_out_start.slice(0, 5) === "00:00") &&
    (!branch.afternoon_check_out_end || branch.afternoon_check_out_end.slice(0, 5) === "23:59");

  const windows = is4Punch
    ? [
        {
          session: "Morning Check-In (Arrival)",
          target: branch.work_start_time?.slice(0, 5) || "08:00",
          window: is24hIn
            ? "Anytime (24/7 Continuous)"
            : `${branch.morning_check_in_start?.slice(0, 5) || "06:00"} – ${branch.morning_check_in_end?.slice(0, 5) || "10:00"}`,
          desc: is24hIn
            ? "All check-in punches recorded at any hour"
            : "Morning arrival check-in punch window (1st scan)",
          dotColor: "bg-emerald-500",
          isAllTime: is24hIn,
        },
        {
          session: "Lunch Out (Break Start)",
          target: branch.break_start_time?.slice(0, 5) || "12:00",
          window: is24hIn
            ? "Anytime (24/7 Continuous)"
            : `${branch.morning_check_out_start?.slice(0, 5) || "11:30"} – ${branch.morning_check_out_end?.slice(0, 5) || "13:30"}`,
          desc: "Midday departure scan to begin lunch break (2nd scan)",
          dotColor: "bg-amber-500",
          isAllTime: is24hIn,
        },
        {
          session: "Lunch In (Break Return)",
          target: branch.break_end_time?.slice(0, 5) || "13:00",
          window: is24hIn
            ? "Anytime (24/7 Continuous)"
            : `${branch.afternoon_check_in_start?.slice(0, 5) || "12:30"} – ${branch.afternoon_check_in_end?.slice(0, 5) || "14:30"}`,
          desc: "Afternoon scan returning from lunch break (3rd scan)",
          dotColor: "bg-sky-500",
          isAllTime: is24hIn,
        },
        {
          session: "Evening Check-Out (Departure)",
          target: branch.work_end_time?.slice(0, 5) || "17:00",
          window: is24hOut
            ? "Anytime (24/7 Continuous)"
            : `${branch.afternoon_check_out_start?.slice(0, 5) || "16:00"} – ${branch.afternoon_check_out_end?.slice(0, 5) || "22:00"}`,
          desc: is24hOut
            ? "All check-out punches recorded at any hour"
            : "Evening departure check-out punch window (4th scan)",
          dotColor: "bg-indigo-500",
          isAllTime: is24hOut,
        },
      ]
    : [
        {
          session: "Morning Check-In (Arrival)",
          target: branch.work_start_time?.slice(0, 5) || "08:00",
          window: is24hIn
            ? "Anytime (24/7 Continuous)"
            : `${branch.morning_check_in_start?.slice(0, 5) || "06:00"} – ${branch.morning_check_in_end?.slice(0, 5) || "10:00"}`,
          desc: is24hIn
            ? "Daily arrival scan recorded anytime"
            : "Morning arrival check-in punch window (1st scan of the day)",
          dotColor: "bg-emerald-500",
          isAllTime: is24hIn,
        },
        {
          session: "Lunch Break (Automatic Deduction)",
          target: `${branch.break_start_time?.slice(0, 5) || "12:00"} – ${branch.break_end_time?.slice(0, 5) || "13:00"}`,
          window: "Auto Deducted (No Scan Needed)",
          desc: "Midday break hour is automatically deducted from daily total without biometric punching",
          dotColor: "bg-amber-400",
          isAllTime: true,
        },
        {
          session: "Evening Check-Out (Departure)",
          target: branch.work_end_time?.slice(0, 5) || "17:00",
          window: is24hOut
            ? "Anytime (24/7 Continuous)"
            : `${branch.afternoon_check_out_start?.slice(0, 5) || "16:00"} – ${branch.afternoon_check_out_end?.slice(0, 5) || "22:00"}`,
          desc: is24hOut
            ? "Daily departure scan recorded anytime"
            : "Evening departure check-out punch window (2nd scan of the day)",
          dotColor: "bg-indigo-500",
          isAllTime: is24hOut,
        },
      ];

  return (
    <div className="bg-white rounded-xl border border-border overflow-hidden">
      <div className="px-5 py-3.5 border-b border-border flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <i className="ri-time-line text-primary dark:text-sky-400 text-sm" />
          <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Punch Windows")}</h3>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border ${
            is4Punch
              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
              : "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 border-blue-200 dark:border-blue-800"
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${is4Punch ? "bg-emerald-500" : "bg-blue-500"}`} />
          {is4Punch ? $ui("4-Punch Multi-Session") : $ui("2-Punch Standard")}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-muted border-b border-border text-[11px] font-bold text-muted-foreground">
              <th className="py-2.5 px-5">{$ui("Session")}</th>
              <th className="py-2.5 px-5">{$ui("Allowed Window")}</th>
              <th className="py-2.5 px-5 text-right">{$ui("Standard Time")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {windows.map((w) => (
              <tr
                key={w.session}
                className="hover:bg-accent transition-colors"
              >
                <td className="py-3 px-5">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2 h-2 rounded-full ${w.dotColor} shrink-0`} />
                    <span className="font-bold text-foreground">
                      {w.session}
                    </span>
                  </div>
                </td>
                <td className="py-3 px-5">
                  <span
                    className={`inline-block font-mono text-xs font-bold px-2.5 py-0.5 rounded-md ${
                      w.isAllTime
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/50"
                        : "bg-muted text-foreground border border-border"
                    }`}
                  >
                    {w.window}
                  </span>
                </td>
                <td className="py-3 px-5 text-right font-mono font-bold text-foreground text-xs">
                  {w.target}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
