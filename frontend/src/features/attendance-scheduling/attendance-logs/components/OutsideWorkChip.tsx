import { useUiText } from "@/hooks/useUiText";
import type { AttendanceRecord } from "../types";
import { isOutsideWorkAttendance } from "./outsideWorkDetails";
import { outsideCheckoutDetails } from "../outsideCheckoutDetails";

/**
 * Marks a normal attendance row whose punch was taken outside the office
 * (Working Outside / mission check-in). Sits next to the sibling chips
 * (Outside checkout, Auto checkout) so the reason for the odd punch is
 * readable straight from the log.
 */
export function OutsideWorkChip({ record }: { record: AttendanceRecord }) {
  const $ui = useUiText();
  if (!record.clock_in || !isOutsideWorkAttendance(record)) return null;
  // One outside badge is enough: when the check-out was also outside, the
  // Outside chip already explains the punch and carries its reason/evidence.
  if (outsideCheckoutDetails(record)) return null;

  return (
    <span
      title={$ui("Checked in outside the office")}
      className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
    >
      <i aria-hidden="true" className="ri-map-pin-user-line" />
      {$ui("Outside Work")}
    </span>
  );
}
